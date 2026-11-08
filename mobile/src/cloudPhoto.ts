// Maps photos present in the public asset export; unmapped photos use their bundled copy.
export const cloudPhotoAssets: Readonly<Record<string, string>> = Object.freeze({
  "wash": "wash.8f9e63d4358366b5cb13e2673695975b.jpg",
  "spoons": "spoons.4d96039f39e57bd1d551402499bd3dbf.jpg",
  "cup": "cup.6ee25418fa7da62f10689e6feb8f17a6.jpg",
  "colander": "colander.2e3bd13ca27bfd29c655c940b2fe2cfc.jpg",
  "mitt": "mitt.4ac3bf1f0c1c777e35b1db552c1ed5a3.jpg",
  "cut": "cut.d7b4ecc32ec9ccd72a6a64ee4884f301.jpg",
  "bowl": "bowl.087f0e9a0e035d9e6d3367acfa0cd479.jpg",
  "spoon": "spoon.d43ea1d647005213cc0ad93611ed9e25.jpg",
  "wrap": "wrap.1aeca2878b33a875a0797cdacf8998c4.jpg",
  "sandwich": "sandwich.c09d42fe58980f68724a19225d01cca1.jpg",
  "pizza": "pizza.3a9d4a4bab2f9dc2cd2cbe5465efcf76.jpg",
  "banana": "banana.c2e3a2e6b0046ec706d9f757947d7058.jpg",
  "saucepan": "saucepan.4cebadd3f2b19b8fd7fa57c37d78da99.jpg",
  "boiling": "boiling-water.13ff6cc3e4e0a0dedee4d030122b1d27.jpg",
  "pan": "frying-pan.95a7d5656dd0a1617c78a4528181f3c6.jpg",
  "stirring": "stirring.93fe6724d1f0c16ec36d3ba8c0e6ca23.jpg",
  "thermometer": "thermometer.2273d0a5b0144dd6c352b765c58b2762.jpg",
  "cleanup": "wash-dishes.df66b71152e3396ec5ae98442d2218c0.jpg",
  "dryHands": "dry-hands.e6334703c93ee0a0484d876790395b8c.jpg",
  "fridge": "refrigerator.f3dce30dd12514b51547a09e9d9db8aa.jpg",
  "pasta": "tomato-pasta.394ed21ed34d4b9749d4596352c02e95.jpg",
  "taco": "beef-taco.ee42f8144761c770e8df1240fa95ff81.jpg",
  "kungpao": "kung-pao.73f404f4f90baccfbbfd94e775a9d7cc.jpg",
  "bananaYogurt": "banana-yogurt.921d6a76860afce596e2da4f951325ee.jpg",
  "bananaWhole": "banana-whole.b7421dfa2762026912a9cde3a3a1a2fe.jpg",
  "bananaPeeled": "banana-peeled.0a455037ae0d9e2e2822da6529570879.jpg",
  "yogurt": "plain-yogurt.c55c85c5268ece9613cf46220e77181e.jpg",
  "bananaMashed": "mashed-banana.78159b230bb3de03a7179cd1b5277bfe.jpg",
  "measuringPair": "measuring-pair.0d069510a03bddb8c585dc195648b152.jpg",
  "spreading": "spreading-bread.452efb80159f55ab6e45b3f6e00466e9.jpg",
  "bread": "sliced-bread.8c6c08f6d993d6db57c55623047b7e4d.jpg",
  "lettuce": "lettuce.2e8a7eb6241981e1d4fc26f09cd9b9a9.jpg",
  "cucumber": "cucumber.8081f2fc6dd7a9be72771c9fd59d43d4.jpg",
  "fork": "fork.2a18563c25d1eb26c3c9106414c6bd52.jpg",
  "scale": "kitchen-scale.d67619386e778a32a1a704991397a7ee.jpg",
  "carrot": "grated-carrot.3ddd099d7d3cab1feaead95a5f39a25d.jpg",
  "cheese": "grated-cheese.27b1ca6ae3ffd3091f4e9ddecfa4caf8.jpg",
  "chickpeas": "chickpeas.2ffa59055056ddcb9e9fae42095e5ac0.jpg"
});

export const CLOUD_PHOTO_TIMEOUT_MS = 2000;
const PHOTO_ORIGIN = "https://kind-kitchen-communihacks.xuechuifengxiaoxiami.chatgpt.site/assets/assets/photos/";

/** Two cacheable sizes cover cards and enlarged/high-density views without upscaling. */
export function cloudPhotoWidth(layoutWidth: number, pixelRatio: number, enlarged = false): 640 | 1280 {
  if (enlarged) return 1280;
  const width = Number.isFinite(layoutWidth) && layoutWidth > 0 ? layoutWidth : 320;
  const density = Number.isFinite(pixelRatio) && pixelRatio > 0 ? Math.min(pixelRatio, 4) : 1;
  return width * density > 640 ? 1280 : 640;
}

/** Only our known real photographs can be fetched; no user URLs or image generation. */
export function cloudPhotoUrl(photoId: string, width: number = 640): string | null {
  if (!Object.prototype.hasOwnProperty.call(cloudPhotoAssets, photoId)) return null;
  const size = width === 1280 ? 1280 : 640;
  const source = PHOTO_ORIGIN + cloudPhotoAssets[photoId];
  return "https://res.cloudinary.com/rmhwgovd/image/fetch/f_auto,q_auto,w_" + size + ",c_limit/" + encodeURIComponent(source);
}
