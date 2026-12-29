// The invite page. On phones that can share files, one button opens the share
// sheet, which can also save the image to Photos. Elsewhere it downloads.
"use strict";

const card = $("card");

async function prepareSharing() {
  if (!navigator.canShare) return;
  const image = await (await fetch(card.src)).blob();
  const files = [new File([image], "invite-european-travel-tips.png", { type: "image/png" })];
  if (!navigator.canShare({ files })) return;
  $("share").addEventListener("click", () => navigator.share({ files }).catch(() => {}));
  $("share").hidden = false;
  $("save").hidden = true;
}
// If anything goes wrong, the download link stays in place.
prepareSharing().catch(() => {});
