// Reusable "Are you sure?" dialog for deletes. Rendered as a centered modal.
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, fonts, radius, space } from '../../lib/theme';

export function ConfirmDelete({
  visible,
  title = 'Delete this?',
  message = 'This cannot be undone.',
  onCancel,
  onConfirm,
  busy,
}: {
  visible: boolean;
  title?: string;
  message?: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.row}>
            <Pressable style={[styles.btn, styles.cancel]} onPress={onCancel} disabled={busy}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.delete]}
              disabled={busy}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                onConfirm();
              }}
            >
              {busy ? (
                <ActivityIndicator color={colors.card} size="small" />
              ) : (
                <Text style={styles.deleteText}>Delete</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,27,45,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.xl,
    width: '100%',
  },
  title: { fontFamily: fonts.headline, fontSize: 20, lineHeight: 26, color: colors.text },
  message: { fontFamily: fonts.body, fontSize: 15, color: colors.mutedText, marginTop: space.xs, marginBottom: space.xl },
  row: { flexDirection: 'row', gap: space.sm },
  btn: { flex: 1, borderRadius: radius.pill, paddingVertical: space.sm + 4, alignItems: 'center' },
  cancel: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.text, fontFamily: fonts.label, fontSize: 15 },
  delete: { backgroundColor: colors.danger },
  deleteText: { color: colors.card, fontFamily: fonts.label, fontSize: 15 },
});
