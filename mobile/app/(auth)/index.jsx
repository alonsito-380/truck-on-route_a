import { Redirect } from 'expo-router';

// "/" while signed out: every other "/" route is protected by role, so send people to the login.
export default function AuthIndex() {
  return <Redirect href="/login" />;
}
