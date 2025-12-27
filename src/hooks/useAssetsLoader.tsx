import { useState, useEffect } from "react";
import { Assets, settings, SCALE_MODES, Sprite } from "pixi.js";
import { TextureAtlas } from "pixi-spine";

interface SpineData {
  spineAtlas: TextureAtlas;
  spineData: any;
}

export interface Characters {
  plane: SpineData;
  bg: Sprite;
  crash: SpineData;
}

// Define the type for loaded textures
export interface LoadedTextures {
  characters: Characters;
}

const useAssetsLoader = () => {
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [loadedTextures, setLoadedTextures] = useState<LoadedTextures | null>(
    null
  );
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const loadAssets = async () => {
      settings.SCALE_MODE = SCALE_MODES.LINEAR;
      if (settings.RENDER_OPTIONS) {
        settings.RENDER_OPTIONS.antialias = true;
      }
      try {
        // console.log("Loading assets...");
        await Assets.load([
          "./assets/plane/plane.json",
          "./assets/bg.png",
          "./assets/crash/crash.json",
        ]);

        console.log("Assets loaded successfully");

        const textures: LoadedTextures = {
          characters: {
            plane: Assets.cache.get("./assets/plane/plane.json"),
            bg: Assets.cache.get("./assets/bg.png"),
            crash: Assets.cache.get("./assets/crash/crash.json"),
          },
        };

        // console.log("Loaded textures:", textures);

        setLoadedTextures(textures);
        setIsLoaded(true);
      } catch (err) {
        console.error("Error while loading assets", err);
        setError(err as Error);
        setIsLoaded(false);
      }
    };

    loadAssets();
  }, []);

  return { isLoaded, loadedTextures, error };
};

export default useAssetsLoader;
