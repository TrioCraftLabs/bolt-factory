// Android-only. Test IDs are Google's public demo IDs and generate no revenue.
export const AD_CONFIG = Object.freeze({
  mode: 'test',
  appId: 'ca-app-pub-3940256099942544~3347511713',
  rewardedId: 'ca-app-pub-3940256099942544/5224354917',
  interstitialId: 'ca-app-pub-3940256099942544/1033173712',
  audienceReviewed: false,
  childDirected: false,
  underAgeOfConsent: false,
  maxAdContentRating: 'General',
  loadTimeout: 12000,
});

export function validConfig(c) {
  const prefix = 'ca-app-pub-3940256099942544';
  if (c.mode === 'off') {
    return true;
  }
  if (
    !/^ca-app-pub-\d{16}~\d{10}$/.test(c.appId) ||
    ![c.rewardedId, c.interstitialId].every((v) => /^ca-app-pub-\d{16}\/\d{10}$/.test(v))
  ) {
    return false;
  }
  if (c.mode === 'test') {
    return (
      c.appId === prefix + '~3347511713' &&
      c.rewardedId === prefix + '/5224354917' &&
      c.interstitialId === prefix + '/1033173712'
    );
  }
  return (
    c.mode === 'live' &&
    c.audienceReviewed === true &&
    !c.childDirected &&
    !c.underAgeOfConsent &&
    ![c.appId, c.rewardedId, c.interstitialId].some((v) => v.startsWith(prefix)) &&
    [c.rewardedId, c.interstitialId].every((v) => v.split('/')[0] === c.appId.split('~')[0]) &&
    c.rewardedId !== c.interstitialId
  );
}
