import { Application } from "pixi.js";
import { useEffect, useRef } from "react";
import useAssetsLoader from "../../hooks/useAssetsLoader";
import { Line } from "./line";

export let app: Application;

const Canvas = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<Application | null>(null);
  const WrapperRef = useRef<Line | null>(null);
  const { isLoaded, loadedTextures, error } = useAssetsLoader();

  useEffect(() => {
    if (isLoaded && loadedTextures) {
      initializeGame(loadedTextures);
    }

    if (error) {
      console.error("Error loading assets:", error);
    }

    const handleResize = () => {
      if (containerRef.current && appRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        appRef.current.renderer.resize(clientWidth, clientHeight);
        WrapperRef.current?.onResize();
        // WrapperRef.current?.updateScaleAndPosition();
        // WrapperRef.current?.generateBezierCurve();
      }
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [isLoaded, loadedTextures, error]);

  const initializeGame = (textures: any) => {
    if (!containerRef.current || !canvasRef.current) return;

    app = new Application({
      view: canvasRef.current,
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
      // backgroundColor: "#7A73D1",
      autoDensity: true,
      antialias: true,
      resolution: window.devicePixelRatio,
    });

    (globalThis as any).__PIXI_APP__ = app;

    appRef.current = app;

    WrapperRef.current = new Line(app, textures);

    WrapperRef.current?.scale.set(1, 1);
    app.stage.addChild(WrapperRef.current);
  };

  return (
    <div
      ref={containerRef}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        overflowX: "hidden",
        // borderColor: "red",
      }}
    >
      {/* <button onClick={() => WrapperRef.current?.startAnimation()}>
        Start Animation
      </button>

      <button onClick={() => WrapperRef.current?.crashAnimation()}>
        crash Animation
      </button>

      <button onClick={() => WrapperRef.current?.resetAnimation()}>
        reset Animation
      </button> */}

      <canvas ref={canvasRef} style={{ display: "block" }} />
    </div>
  );
};

export default Canvas;
