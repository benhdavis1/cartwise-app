// Store coupons: the store's own coupon page inside Cartwise, under the shopper's own sign-in,
// with the shopper's list for that store on top so they know what to look for.
// Cartwise does not tap anything on the page: the shopper clips the coupons they want.
// (Stores ignore automated taps and their rules don't allow automated clipping.)
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView as RNWebView, type WebViewProps } from 'react-native-webview';
import type { ShouldStartLoadRequest, WebViewNavigation } from 'react-native-webview/lib/WebViewTypes';
import { IT } from '../data/catalog';
import { clipTargetFor } from '../lib/clip';
import { plan } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Note } from '../components/ui';
import { C } from '../components/theme';

// react-native-webview's class typing collapses to `never` under TypeScript 6, so give it a plain type.
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps>;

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

export function ClipScreen({ storeId, onClose }: { storeId: string; onClose: () => void }) {
  const { state } = useApp();
  const ins = useSafeAreaInsets();
  const st = state.stores.find((s) => s.id === storeId);
  const target = st ? clipTargetFor(st.chain) : null;
  const [loading, setLoading] = useState(true);
  const [host, setHost] = useState('');
  const [showList, setShowList] = useState(true);

  // What this week's plan buys at this store: the things worth finding a coupon for.
  const items = useMemo(() => {
    const r = plan(state);
    if (!r.ok) return [];
    return r.lines.filter((l) => l.sid === storeId && !l.have).map((l) => IT[l.iid]?.n).filter(Boolean) as string[];
  }, [state, storeId]);

  if (!st || !target) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, padding: 24, paddingTop: ins.top + 24 }}>
        <Text style={{ fontSize: 17 }}>This store has no coupon page Cartwise can open yet.</Text>
        <Btn label="Close" onPress={onClose} style={{ marginTop: 16 }} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingTop: ins.top + 6, paddingHorizontal: 14, paddingBottom: 10, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, fontWeight: '800', fontSize: 17 }}>{target.label} coupons</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close"><Text style={{ fontSize: 16, fontWeight: '700', color: C.g }}>Done</Text></Pressable>
        </View>
        {onStoreSite(host, target.site, target.family) ? (
          <Note numberOfLines={1}>🔒 {host || target.site}</Note>
        ) : (
          <Text style={{ color: C.warn, fontSize: 12, fontWeight: '700' }} numberOfLines={2}>
            You're on {host}, not {target.site}. Only sign in on the store's own site.
          </Text>
        )}
        <Pressable onPress={() => setShowList((v) => !v)} style={{ marginTop: 8 }}>
          <Text style={{ fontWeight: '700', fontSize: 14 }}>
            {items.length ? `Your list here: ${items.length} item${items.length === 1 ? '' : 's'}` : 'Nothing on your list at this store this week'}
            <Text style={{ color: C.g }}>{items.length ? (showList ? '  Hide' : '  Show') : ''}</Text>
          </Text>
        </Pressable>
        {showList && items.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }} contentContainerStyle={{ gap: 6 }}>
            {items.map((n) => (
              <View key={n} style={{ backgroundColor: C.gl, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
                <Text style={{ fontSize: 13, color: C.g, fontWeight: '600' }}>{n}</Text>
              </View>
            ))}
          </ScrollView>
        )}
        <Note style={{ marginTop: 6, fontSize: 12.5 }}>
          Sign in, then tap Clip on the coupons that match. Clips go to your {target.label} account and apply at checkout.
        </Note>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 12 }}>
          {loading && <ActivityIndicator color={C.g} />}
          <Pressable onPress={() => Linking.openURL(target.couponsUrl)}>
            <Text style={{ color: C.g, fontWeight: '700', fontSize: 13 }}>Open in Safari or the {target.label} app</Text>
          </Pressable>
        </View>
      </View>

      <WebView
        source={{ uri: target.couponsUrl }}
        onLoadEnd={() => setLoading(false)}
        onNavigationStateChange={(n: WebViewNavigation) => {
          try { setHost(new URL(n.url).hostname); } catch { /* ignore */ }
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
    </View>
  );
}
