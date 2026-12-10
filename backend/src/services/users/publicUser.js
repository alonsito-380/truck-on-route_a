const photoVersionOf = (photoPath) =>
  String(photoPath)
    .split('/')
    .pop()
    .replace(/\.[a-z]+$/i, '')
    .slice(0, 12);

/** What the API returns about a user: never the password hash or internal paths. */
export function toPublicUser(user, address) {
  const result = {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    photoUrl: user.photoPath ? '/api/v1/me/photo' : null,
    // Changes with every new photo (its random file name, not the path), so the apps reload it.
    photoVersion: user.photoPath ? photoVersionOf(user.photoPath) : null,
    preferences: {
      notificationsEnabled: user.notificationsEnabled,
      remindersEnabled: user.remindersEnabled,
      theme: user.theme,
    },
    // Accepted privacy notice; the app asks again when the current version is different.
    privacy: {
      version: user.privacyVersion ?? null,
      acceptedAt: user.privacyAcceptedAt ? new Date(user.privacyAcceptedAt).toISOString() : null,
    },
  };
  if (address !== undefined) result.address = address;
  return result;
}
