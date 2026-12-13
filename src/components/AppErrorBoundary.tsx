// Catches errors thrown by live queries (useQuery throws during render).
// An auth error means the phone token was revoked or expired, so the app
// offers to pair again. Anything else shows the message and a retry.
import { Component, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ConvexError } from 'convex/values';
import { theme, radius, space } from '../lib/theme';

type Props = { children: ReactNode; onSignOut: () => void };
type State = { error: unknown };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    // ConvexError carries a `kind`. The backend sends kind "auth" for a bad or expired token.
    const isAuth = error instanceof ConvexError && (error.data as { kind?: string })?.kind === 'auth';
    const message = isAuth
      ? 'This iPhone is no longer paired. Pair it again from your Mac.'
      : error instanceof Error
        ? error.message
        : 'Something went wrong.';

    return (
      <View style={styles.wrap}>
        <Text style={styles.title}>{isAuth ? 'Pairing ended' : 'Something went wrong'}</Text>
        <Text style={styles.body}>{message}</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={() => {
            if (isAuth) this.props.onSignOut();
            this.setState({ error: null });
          }}
        >
          <Text style={styles.buttonText}>{isAuth ? 'Pair again' : 'Try again'}</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg, padding: space.lg, justifyContent: 'center', gap: space.sm },
  title: { fontSize: 22, fontWeight: '700', color: theme.ink },
  body: { fontSize: 15, color: theme.muted, lineHeight: 21 },
  button: { marginTop: space.md, backgroundColor: theme.inverse, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: theme.inverseInk, fontSize: 16, fontWeight: '600' },
});
