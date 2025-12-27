import { AnimatedSprite, Texture } from "pixi.js";

export const createAnimatedSprite = (textures: Texture[], options: any) => {
  if (!textures || textures.length === 0) {
    console.error("Animation textures are missing or empty", textures);
    return null;
  }

  const sprite = new AnimatedSprite(textures);
  sprite.x = options.x || 0;
  sprite.y = options.y || 0;
  sprite.animationSpeed = options.animationSpeed || 0.1;
  sprite.loop = options.loop !== undefined ? options.loop : true;
  sprite.play();
  return sprite;
};
