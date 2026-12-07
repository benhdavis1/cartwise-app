// Back up and restore: everything is on this phone only, so let the shopper keep a copy.
import React, { useState } from 'react';
import { Alert, Share, TextInput, View } from 'react-native';
import { backupSummary, fromBackup, toBackup } from '../lib/backup';
import { cancelWeekly, scheduleWeekly } from '../lib/device';
import { useApp } from '../lib/state';
import { Btn, Note } from '../components/ui';
import { C } from '../components/theme';

export function BackupEdit() {
  const { state, update } = useApp();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const restore = () => {
    const r = fromBackup(text);
    if (!r.ok) { setMsg(r.why); return; }
    Alert.alert('Restore this backup?', `It replaces everything in Cartwise on this phone with: ${backupSummary(r.state)}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Restore', style: 'destructive', onPress: () => {
          update(() => r.state);
          if (r.state.reminder?.on) scheduleWeekly(r.state.reminder).catch(() => {}); else cancelWeekly().catch(() => {});
          setText(''); setMsg('Restored.');
        },
      },
    ]);
  };
  return (
    <View style={{ gap: 10 }}>
      <Note>Cartwise keeps everything on this phone only. Save a backup to Notes or email it to yourself, and paste it back here if you ever reinstall or change phones.</Note>
      <Btn small label="Save a backup" style={{ alignSelf: 'flex-start' }} onPress={() => { Share.share({ message: toBackup(state) }).catch(() => {}); }} />
      <TextInput value={text} onChangeText={(t) => { setText(t); setMsg(''); }} multiline placeholder="Paste a backup here to restore it" placeholderTextColor={C.mute}
        accessibilityLabel="Paste a backup" style={{ backgroundColor: C.bg, borderRadius: 10, padding: 10, minHeight: 70, maxHeight: 140, fontSize: 13 }} />
      {text.trim().length > 0 && <Btn small kind="ghost" label="Restore" style={{ alignSelf: 'flex-start' }} onPress={restore} />}
      {msg ? <Note style={{ color: msg === 'Restored.' ? C.g : C.warn }}>{msg}</Note> : null}
    </View>
  );
}
