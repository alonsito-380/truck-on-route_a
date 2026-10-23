/** What the API returns about a user: never the password hash or internal paths. */
export function toPublicUser(user, address) {
  const result = {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    photoUrl: user.photoPath ? '/api/v1/me/photo' : null,
    preferences: {
      notificationsEnabled: user.notificationsEnabled,
      remindersEnabled: user.remindersEnabled,
      theme: user.theme,
    },
  };
  if (address !== undefined) result.address = address;
  return result;
}
