export function googleProfile(identities: unknown) {
  if (!Array.isArray(identities)) return null;
  const data = identities.find(i => i?.provider === "google")?.identity_data;
  if (!data) return null;
  const name = typeof data.full_name === "string" ? data.full_name : data.name;
  const picture = data.picture ?? data.avatar_url;
  const avatar = typeof picture === "string" && picture.length < 1024 &&
    /^https:\/\/lh[0-9]+\.googleusercontent\.com\/[a-z0-9_./=-]+$/i.test(picture) ? picture : null;
  return { name: typeof name === "string" ? name.trim().slice(0, 80) : "", avatar };
}
