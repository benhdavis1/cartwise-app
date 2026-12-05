// "Real prices" card on the Stores screen: paste Kroger developer codes once, then update
// Kroger-family store prices (Kroger, Mariano's, Ralphs...) straight from Kroger.
// The codes are kept in their own spot on the phone, apart from the plan, and never leave it
// except to sign in to Kroger's API.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { chainByKey } from '../data/chains';
import { ITEMS } from '../data/catalog';
import { isKrogerStore, KrogerError, forgetToken, refreshStore, type KrogerKeys } from '../lib/kroger';
import { minutesFromHome } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Card, Note } from '../components/ui';
import { C } from '../components/theme';

const KEYS = 'cartwise.kroger.v1';
const MAX_STORES = 4; // nearest Kroger-family stores to update in one go

const input = { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, height: 46, fontSize: 15, color: C.ink, marginTop: 8 } as const;

export function LivePrices() {
  const { state, update } = useApp();
  const [keys, setKeys] = useState<KrogerKeys | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [id, setId] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEYS)
      .then((raw) => { if (raw) setKeys(JSON.parse(raw)); })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const kStores = state.stores
    .filter((s) => isKrogerStore(s) && state.allowed[s.id] !== false)
    .sort((a, b) => minutesFromHome(a, state.place) - minutesFromHome(b, state.place))
    .slice(0, MAX_STORES);

  if (!loaded || !state.stores.length) return null;
  if (!kStores.length)
    return (
      <Card>
        <Text style={{ fontWeight: '700' }}>Real prices</Text>
        <Note style={{ marginTop: 4 }}>
          Live prices work for Kroger-family stores (Kroger, Mariano's, Ralphs, Fred Meyer, King Soopers and more). None are turned on near you, so prices here are estimates.
        </Note>
      </Card>
    );

  const names = [...new Set(kStores.map((s) => chainByKey(s.chain).name))].join(' and ');

  const save = async () => {
    const k = { id: id.trim(), secret: secret.trim() };
    if (!k.id || !k.secret) { setMsg({ text: 'Paste both the client ID and the client secret.', bad: true }); return; }
    await AsyncStorage.setItem(KEYS, JSON.stringify(k)).catch(() => {});
    setKeys(k); setId(''); setSecret(''); setMsg(null);
    run(k);
  };

  const remove = async () => {
    await AsyncStorage.removeItem(KEYS).catch(() => {});
    forgetToken(); setKeys(null); setMsg(null);
  };

  const run = async (k: KrogerKeys) => {
    setMsg(null);
    const done: string[] = [];
    try {
      for (const st of kStores) {
        setBusy(`Checking ${st.name}…`);
        const r = await refreshStore(st, k, (n, t) => setBusy(`Checking ${st.name}: ${n} of ${t}`));
        const at = new Date().toISOString();
        update((d) => {
          const s = d.stores.find((x) => x.id === r.storeId);
          if (!s) return;
          if (r.loc) s.krogerLoc = r.loc;
          s.live = r.prices; s.liveAt = at;
        });
        done.push(r.loc ? `${st.name}: ${r.matched} of ${r.tried} items priced` : `${st.name}: Kroger has no store listed at that spot`);
      }
      setMsg({ text: done.join('\n') });
    } catch (e) {
      const plain = e instanceof KrogerError ? e.plain : "Something went wrong reading Kroger's prices. Try again.";
      setMsg({ text: [...done, plain].join('\n'), bad: true });
    } finally {
      setBusy(null);
    }
  };

  const latest = kStores.map((s) => s.liveAt).filter(Boolean).sort().pop();
  const priced = kStores.reduce((a, s) => a + Object.keys(s.live ?? {}).length, 0);

  return (
    <Card>
      <Text style={{ fontWeight: '700' }}>Real prices for {names}</Text>
      {!keys ? (
        <>
          <Note style={{ marginTop: 4 }}>
            Paste the client ID and client secret from your free Kroger developer app. They stay on this phone and are only used to read prices.
          </Note>
          <TextInput value={id} onChangeText={setId} placeholder="Client ID" placeholderTextColor={C.mute} autoCapitalize="none" autoCorrect={false} style={input} />
          <TextInput value={secret} onChangeText={setSecret} placeholder="Client secret" placeholderTextColor={C.mute} autoCapitalize="none" autoCorrect={false} secureTextEntry style={input} />
          <Btn small label="Save and get prices" onPress={save} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        </>
      ) : (
        <>
          <Note style={{ marginTop: 4 }}>
            {latest
              ? `${priced} prices from Kroger, last updated ${new Date(latest).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}. Sale prices are used when there is one.`
              : `Ready to read today's prices for the ${ITEMS.length} items Cartwise plans with.`}
          </Note>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <Btn small label={busy ? 'Updating…' : 'Update prices'} disabled={!!busy} onPress={() => run(keys)} />
            <Btn small kind="ghost" label="Remove codes" disabled={!!busy} onPress={remove} />
          </View>
        </>
      )}
      {busy && <Note style={{ marginTop: 8 }}>{busy}</Note>}
      {msg && <Text style={{ marginTop: 8, lineHeight: 19, color: msg.bad ? C.warn : C.g }}>{msg.text}</Text>}
    </Card>
  );
}
