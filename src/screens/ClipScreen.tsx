// Clip all: the store's own coupon page in an in-app browser, under the shopper's own
// sign-in on their own phone. Cartwise never reads or stores the password; it only presses
// the page's Clip buttons, at a human pace, after the shopper taps Clip all.
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type { ShouldStartLoadRequest, WebViewNavigation } from 'react-native-webview/lib/WebViewTypes';
import { chainByKey } from '../data/chains';
import { CLIP_LIMIT, CLIP_SCRIPT, STOP_SCRIPT, clipTargetFor, type ClipMsg } from '../lib/clip';
import { useApp } from '../lib/state';
import { Btn, Note } from '../components/ui';
import { C } from '../components/theme';

// react-native-webview's class typing collapses to `never` under TypeScript 6, so give it a plain type.
type WebViewHandle = { injectJavaScript: (js: string) => void; reload: () => void };
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;

type Phase = 'intro' | 'loading' | 'ready' | 'running' | 'done' | 'signin' | 'check' | 'error';

// Hosts the store's sign-in and coupon pages are expected on. Anything else gets a warning,
// so the shopper only types a password on the store's own site.
const TRUSTED: Record<string, RegExp> = {
  kroger: /(^|\.)(kroger\.com|krogercdn\.com)$/i,
  albertsons: /(^|\.)(albertsons\.com|albertsonscompanies\.com|okta\.com)$/i,
};
export function onStoreSite(host: string, site: string, family: string) {
  if (!host) return true;
  const root = site.replace(/^www\./, '');
  return host === root || host.endsWith('.' + root) || !!TRUSTED[family]?.test(host);
}

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function ClipScreen({ storeId, onClose }: { storeId: string; onClose: () => void }) {
  const { state, update } = useApp();
  const ins = useSafeAreaInsets();
  const web = useRef<WebViewHandle>(null);
  const st = state.stores.find((s) => s.id === storeId);
  const target = st ? clipTargetFor(st.chain) : null;
  const seenIntro = state.clipIntroSeen;
  const [phase, setPhase] = useState<Phase>(seenIntro ? 'loading' : 'intro');
  const [count, setCount] = useState({ clipped: 0, seen: 0, failed: 0 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [waitSecs, setWaitSecs] = useState(0);
  const [note, setNote] = useState('');
  const [host, setHost] = useState('');
  const [nonce, setNonce] = useState(0); // bump to reopen the coupon page

  if (!st || !target) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, padding: 24, paddingTop: ins.top + 24 }}>
        <Text style={{ fontSize: 17 }}>Cartwise can't clip coupons for this store yet.</Text>
        <Btn label="Close" onPress={onClose} style={{ marginTop: 16 }} />
      </View>
    );
  }

  // If iOS closes a long page mid-run (it goes blank), reopen it and carry on, counting from where it was.
  const base = useRef({ clipped: 0, seen: 0 });
  const last = useRef({ clipped: 0, seen: 0 });
  const resumes = useRef(0);
  const resumeOnLoad = useRef(false);

  const onMessage = (e: WebViewMessageEvent) => {
    let m: ClipMsg;
    try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (m.type === 'loading') { setLoadingMore(true); return; }
    if (m.type === 'waiting') { setWaitSecs(m.seconds); return; }
    if (m.type === 'progress') {
      last.current = { clipped: m.clipped, seen: m.seen };
      setLoadingMore(false); setWaitSecs(0);
      setCount({ clipped: base.current.clipped + m.clipped, seen: base.current.seen + m.seen, failed: 0 });
      return;
    }
    if (m.type === 'needs_signin') { setPhase('signin'); return; }
    if (m.type === 'check') { setPhase('check'); return; }
    if (m.type === 'error') { setNote(m.message); setPhase('error'); return; }
    if (m.type === 'done') {
      setLoadingMore(false);
      setWaitSecs(0);
      const total = base.current.clipped + m.clipped;
      setCount({ clipped: total, seen: base.current.seen + m.seen, failed: m.failed });
      const failedNote = m.failed > 0 ? ` ${m.failed} didn't take; tap Again to retry them.` : '';
      setNote(
        m.reason === 'stalled' ? `Stopped after ${m.seen} tries: ${target.label} isn't accepting Cartwise's taps${m.hint ? ` (${m.hint})` : ''}. Nothing else was tapped.` :
        m.reason === 'stopped' ? `Stopped.${failedNote}` :
        m.reason === 'limit' ? `Paused after ${CLIP_LIMIT} coupons.${failedNote} Tap Again to keep going.` :
        m.seen ? (m.failed ? failedNote.trim() : `All checked: they show Clipped on the page and in the ${target.label} app.`) :
        `No unclipped coupons were found.${m.hint ? ` (${m.hint})` : ''}`
      );
      setPhase('done');
      if (total > 0) update((d) => { d.clipLog[chainByKey(st.chain).key] = { at: today(), clipped: total }; });
    }
  };

  const start = (resume = false) => {
    if (!resume) { base.current = { clipped: 0, seen: 0 }; resumes.current = 0; }
    last.current = { clipped: 0, seen: 0 };
    if (!onStoreSite(host, target.site, target.family)) {
      setNote(`This page is on ${host}, not ${target.site}.`);
      setPhase('error');
      return;
    }
    if (!resume) setCount({ clipped: 0, seen: 0, failed: 0 });
    setLoadingMore(false);
    setNote('');
    setPhase('running');
    web.current?.injectJavaScript(CLIP_SCRIPT);
  };
  const stop = () => web.current?.injectJavaScript(STOP_SCRIPT);

  const bar = () => {
    switch (phase) {
      case 'loading':
        return <Row><ActivityIndicator color={C.g} /><Msg>Opening {target.label} coupons…</Msg></Row>;
      case 'ready':
        return <Row><Msg>Sign in on the page if it asks, then tap Clip all.</Msg><Btn small label="Clip all" onPress={() => start()} /></Row>;
      case 'running':
        return (
          <Row>
            <Big n={count.clipped} />
            <Msg>{waitSecs ? `The store is slow to answer. Waiting ${waitSecs} seconds, then trying again…` : loadingMore ? 'Loading more coupons…' : 'Clipping as it goes. Watch the buttons below turn to Clipped.'}</Msg>
            <Btn small kind="ghost" label="Stop" onPress={stop} />
          </Row>
        );
      case 'done':
        return <Row><Big n={count.clipped} /><Msg>{note}</Msg><Btn small kind="ghost" label="Again" onPress={() => start()} /></Row>;
      case 'signin':
        return <Row><Msg>Sign in to your {target.label} account on the page first. Cartwise never sees your password.</Msg><Btn small label="Clip all" onPress={() => start()} /></Row>;
      case 'check':
        return <Row><Msg>The store wants to check you're a person. Finish that on the page yourself, then tap Clip all.</Msg><Btn small label="Clip all" onPress={() => start()} /></Row>;
      case 'error':
        return <Row><Msg>{note.startsWith('This page is on') ? `${note} Go back to the coupon page first.` : note.startsWith('The store page stopped') ? note : `Something went wrong on the page (${note}). Reload and try again.`}</Msg><Btn small kind="ghost" label="Reopen coupons" onPress={() => { setPhase('loading'); setHost(''); setNonce((x) => x + 1); }} /></Row>;
      default:
        return null;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingTop: ins.top + 6, paddingHorizontal: 14, paddingBottom: 10, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, fontWeight: '800', fontSize: 17 }}>{target.label} coupons</Text>
          <Pressable onPress={() => { stop(); onClose(); }} hitSlop={12} accessibilityLabel="Close"><Text style={{ fontSize: 16, fontWeight: '700', color: C.g }}>Done</Text></Pressable>
        </View>
        {onStoreSite(host, target.site, target.family) ? (
          <Note numberOfLines={1}>🔒 {host || target.site}</Note>
        ) : (
          <Text style={{ color: C.warn, fontSize: 12, fontWeight: '700' }} numberOfLines={2}>
            You're on {host}, not {target.site}. Only sign in on the store's own site.
          </Text>
        )}
        {phase !== 'intro' && <View style={{ marginTop: 8 }}>{bar()}</View>}
      </View>

      {phase === 'intro' ? (
        <View style={{ padding: 22, gap: 14 }}>
          <Text style={{ fontSize: 22, fontWeight: '800' }}>How Clip all works</Text>
          {[
            `You sign in to your ${target.label} account on ${target.site}, the store's own page, inside Cartwise. Cartwise never sees or saves your password.`,
            'When you tap Clip all, Cartwise taps each Clip button, about one a second, pressing Load more for you as it goes, and stops when they are all clipped or you tap Stop. At the end it checks each one really shows Clipped.',
            'It only runs while this screen is open and only when you tap the button.',
            `Store sites change, and their terms may not allow automated clipping. Use it on your own account, and stop if the store asks you to.`,
          ].map((t, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={{ color: C.g, fontWeight: '800' }}>{i + 1}</Text>
              <Text style={{ flex: 1, lineHeight: 21, fontSize: 15 }}>{t}</Text>
            </View>
          ))}
          <Btn label="Open the coupon page" onPress={() => { update((d) => { d.clipIntroSeen = true; }); setPhase('loading'); }} />
          <Pressable onPress={() => Linking.openURL(target.couponsUrl)}><Note style={{ textAlign: 'center', fontSize: 13 }}>Or open it in Safari and clip by hand</Note></Pressable>
        </View>
      ) : (
        <WebView
          key={nonce}
          ref={web}
          source={{ uri: target.couponsUrl }}
          onMessage={onMessage}
          onLoadEnd={() => {
            if (resumeOnLoad.current) {
              resumeOnLoad.current = false;
              setTimeout(() => start(true), 2500); // let the page settle, then carry on
              return;
            }
            setPhase((p) => (p === 'loading' ? 'ready' : p));
          }}
          onContentProcessDidTerminate={() => {
            // iOS closed the page (it went blank). Reopen it; mid-run, carry on clipping (twice at most).
            const running = phase === 'running';
            if (running && resumes.current < 2) {
              resumes.current++;
              base.current = { clipped: base.current.clipped + last.current.clipped, seen: base.current.seen + last.current.seen };
              last.current = { clipped: 0, seen: 0 };
              resumeOnLoad.current = true;
              setLoadingMore(true);
            } else {
              setNote('The store page stopped responding and was reopened.');
              setPhase('error');
            }
            setHost('');
            setNonce((x) => x + 1);
          }}
          onNavigationStateChange={(n: WebViewNavigation) => {
            try { setHost(new URL(n.url).hostname); } catch { /* ignore */ }
            if (!n.loading && phase === 'running' && /sign-?in|login/i.test(n.url)) setPhase('signin');
          }}
          onShouldStartLoadWithRequest={(req: ShouldStartLoadRequest) => {
            // Web pages load in the app; anything else (phone links, app links) goes to iOS.
            if (/^(https?:|about:|blob:|data:)/i.test(req.url)) return true;
            Linking.openURL(req.url).catch(() => {});
            return false;
          }}
          sharedCookiesEnabled
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          style={{ flex: 1 }}
        />
      )}
    </View>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{children}</View>;
const Big = ({ n }: { n: number }) => (
  <View style={{ alignItems: 'center', minWidth: 64 }}>
    <Text style={{ fontSize: 30, fontWeight: '900', color: C.g, fontVariant: ['tabular-nums'] }}>{n}</Text>
    <Text style={{ fontSize: 11, fontWeight: '700', color: C.mute }}>clipped</Text>
  </View>
);
const Msg = ({ children }: { children: React.ReactNode }) => <Text style={{ flex: 1, fontSize: 13.5, lineHeight: 18 }}>{children}</Text>;
