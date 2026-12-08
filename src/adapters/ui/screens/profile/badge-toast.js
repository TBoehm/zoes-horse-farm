// Short toast for instantly awarded badges, without interrupting the ride (rule 49): the badge
// emblem and the text of the badge on top of the shared toast (`announce-toast.js`).
import { t } from '../../i18n.js';
import { h } from '../../dom.js';
import { showAnnounceToast } from '../../announce-toast.js';
import { describeBadge } from '../../../../application/badge-overview.js';
import { badgeEmblem } from './badges-screen.js';

export function showBadgeToast(layer, badgeId, durationMs = 3200) {
  const badge = describeBadge(badgeId);
  if (!badge) return null;
  return showAnnounceToast(
    layer,
    {
      id: badgeId,
      icon: badgeEmblem(h, badgeId, true),
      text: t('badge.toast', { name: t(badge.nameKey) }),
    },
    durationMs,
  );
}
