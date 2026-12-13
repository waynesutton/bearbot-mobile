// Launch screen: sends a paired phone to the inbox and an unpaired one to pairing.
import { Redirect } from 'expo-router';
import { useSession } from '../lib/session';

export default function Index() {
  const { ready, session } = useSession();
  if (!ready) return null;
  return <Redirect href={session ? '/inbox' : '/pair'} />;
}
