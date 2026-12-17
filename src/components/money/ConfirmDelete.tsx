// Reusable "Are you sure?" dialog for deletes. Rendered as a centered modal.
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius } from '../../lib/theme';

export function ConfirmDelete({
  visible,
  title = 'Delete this?',
  message = 'This cannot be undone.',
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title?: string;
  message?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.row}>
            <Pressable style={[styles.btn, styles.cancel]} onPress={onCancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.btn, styles.delete]}
              onPress={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                onConfirm();
              }}
            >
              <Text style={styles.deleteText}>Delete</Text>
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
    padding: 32,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 22, width: '100%' },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  message: { fontSize: 14, color: colors.muted, marginTop: 6, marginBottom: 18 },
  row: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, borderRadius: radius.pill, paddingVertical: 12, alignItems: 'center' },
  cancel: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  cancelText: { color: colors.text, fontWeight: '700' },
  delete: { backgroundColor: colors.danger },
  deleteText: { color: '#fff', fontWeight: '700' },
});
