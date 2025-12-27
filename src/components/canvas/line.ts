import { Spine } from "pixi-spine";
import {
  AnimatedSprite,
  Application,
  Container,
  Graphics,
  Text,
  TilingSprite,
  type TickerCallback,
} from "pixi.js";
import type { LoadedTextures } from "../../hooks/useAssetsLoader";
import { getRandomTwoDecimal } from "../../utils/helper";

export class Line extends Container {
  private app: Application;
  private texture: LoadedTextures;
  private background!: TilingSprite;

  private planeSpine: Spine;
  private planeCrash: AnimatedSprite | null = null;

  private rotateFn: TickerCallback<number>;
  private rotateSpeed: number = 0.001;

  private bezierGraphics: Graphics;

  //   -- game state variables ---
  private gameState: string = "ANIM_STARTED1";

  private updateBezierCurveRef!: () => void;

  //   --- for curve line drawing variable ---
  private animationProgress: number = 0;
  private animationDuration = 3;

  private strokeWidth: number = 0;
  private bezierCords: { x: number; y: number }[] = [];
  private currentLineColor: string = "rgba(41, 98, 255, 1)";
  private gradientColors: string[] = [];
  private lineSize = { width: 2 };

  //   --- multiplier text variables---
  private multiplierText: Text;
  private crashedText: Text;

  private multiplierValue = 1.0;
  private multiplierTarget = 1.0;
  private multiplierSpeed = 1;
  private multiplierRunning = false;

  private placeBetTimer: Text;

  // ---- Timer variables ----
  private timerDuration = 7;
  private timerElapsed = 0;
  private timerRunning = false;

  // --- cashout variables ---
  private cashoutButton!: Graphics;
  private cashoutText!: Text;
  private cashoutMessage: Text;
  private cashoutDone = false;
  private cashedOutValue = 0;

  constructor(app: Application, texture: LoadedTextures) {
    super();

    this.app = app;
    this.texture = texture;

    this.scale.set(1 / window.devicePixelRatio);

    // texture.characters.bg.baseTexture.wrapMode = WRAP_MODES.REPEAT;

    this.background = new TilingSprite(
      texture.characters.bg as any,
      window.innerWidth,
      window.innerHeight
    );

    this.addChild(this.background);

    this.bezierGraphics = new Graphics();
    this.addChild(this.bezierGraphics);

    this.planeSpine = new Spine(texture.characters.plane.spineData);
    this.planeSpine.scale.set(0.2);
    this.planeSpine.position.set(
      app.renderer.width / 2,
      app.renderer.height / 2
    );
    this.planeSpine.state.setAnimation(0, "animation", true);
    this.planeSpine.skeleton.setSkinByName("blue");
    this.addChild(this.planeSpine);

    // --- crash animation animated sprite ---
    const crashTextures = Object.keys(
      // @ts-ignore
      texture.characters.crash._frames
    ).map(
      // @ts-ignore
      (frameName) => texture.characters.crash.textures[frameName]
    );
    this.planeCrash = new AnimatedSprite(crashTextures);
    this.planeCrash.animationSpeed = 0.5;
    this.planeCrash.scale.set(0.3);
    this.planeCrash.anchor.set(0.5);
    this.planeCrash.loop = false;
    this.planeCrash.visible = false;
    // this.planeCrash.play();
    this.addChild(this.planeCrash);

    this.multiplierText = new Text("1.0x", {
      fontFamily: "Arial",
      fontSize: 32,
      fill: 0xffffff,
    });
    this.multiplierText.visible = false;
    this.addChild(this.multiplierText);

    this.placeBetTimer = new Text("0", {
      fontFamily: "Arial",
      fontSize: 32,
      fill: 0xffffff,
    });
    this.addChild(this.placeBetTimer);

    this.crashedText = new Text("CRASHED", {
      fontFamily: "Arial",
      fontSize: 32,
      fill: 0xffffff,
    });
    this.crashedText.visible = false;
    this.addChild(this.crashedText);
    this.startTimer();

    this.cashoutMessage = new Text("Cashout Point", {
      fontFamily: "Arial",
      fontSize: 22,
      fill: 0xffffff,
    });
    // this.cashoutMessage.visible = false;
    this.addChild(this.cashoutMessage);

    this.createCashoutButton();

    this.updateBezierCurveRef = this.updateBezierCurve.bind(this);

    this.rotateFn = (delta: number) => {
      this.background.tileTransform.rotation += this.rotateSpeed * delta;
    };

    window.addEventListener("resize", this.onResize);
    this.onResize();
  }

  public startRotation() {
    this.app.ticker.add(this.rotateFn);
  }

  public stopRotation() {
    this.app.ticker.remove(this.rotateFn);
  }

  private createCashoutButton() {
    this.cashoutButton = new Graphics();

    this.cashoutButton
      .beginFill(0x00c853)
      .drawRoundedRect(0, 0, 140, 50, 12)
      .endFill();

    this.cashoutButton.interactive = true;
    this.cashoutButton.cursor = "pointer";

    this.cashoutText = new Text("CASHOUT", {
      fontFamily: "Arial",
      fontSize: 20,
      fill: 0xffffff,
      fontWeight: "bold",
    });

    this.cashoutText.anchor.set(0.5);
    this.cashoutText.x = 70;
    this.cashoutText.y = 25;

    this.cashoutButton.addChild(this.cashoutText);
    // this.cashoutButton.visible = false;

    this.cashoutButton.on("pointerdown", () => {
      const cashout = this.getCurrentMultiplierValue();
      if (
        cashout < this.multiplierTarget &&
        this.gameState === "ANIM_STARTED" &&
        cashout !== 0 &&
        !this.cashoutDone
      ) {
        console.log("cashot done");
        this.cashedOutValue = cashout;
        this.cashoutDone = true;

        this.cashoutMessage.text = `CASHED OUT ${cashout.toFixed(2)}x`;
      } else {
        if (this.cashoutDone && this.gameState === "ANIM_STARTED") {
          this.cashoutMessage.text = `ALREADY CASHED OUT ${this.cashedOutValue.toFixed(
            2
          )}x`;
        } else {
          this.cashoutMessage.text = `Wait for round start`;
        }
        console.log("can't cashout after crash");
      }
    });

    this.addChild(this.cashoutButton);
  }

  //   for linr animation part
  public startAnimation() {
    if (this.gameState === "ANIM_STARTED") return;
    this.gameState = "ANIM_STARTED";

    this.app.ticker.add(this.updateBezierCurveRef);
  }

  public crashAnimation() {
    this.app.ticker.remove(this.updateBezierCurveRef);

    this.bezierGraphics.clear();

    const startPoint = this.bezierCords[1];

    if (this.planeCrash) {
      this.planeCrash.stop();
      this.planeCrash.visible = true;
      this.planeCrash.loop = false;
      this.planeCrash.gotoAndStop(0);

      this.planeCrash.onComplete = () => {
        console.log("Crash animation completed");
        if (this.planeCrash) this.planeCrash.visible = false;
      };

      this.planeCrash.play();
    }
    // console.log("Crash animation started", startPoint);
    this.stopRotation();
    this.planeSpine.visible = false;
    this.gameState = "CRASHED";
  }

  private updateFootballPosition(progressIndex: number) {
    if (this.bezierCords.length === 0) return;

    const point = this.bezierCords[progressIndex];
    if (point) {
      this.planeSpine.rotation =
        Math.PI / 2 +
        Math.atan2(
          point.y - (this.bezierCords[progressIndex - 1]?.y || point.y),
          point.x - (this.bezierCords[progressIndex - 1]?.x || point.x)
        );
      this.planeSpine.position.set(point.x, point.y);

      if (this.planeCrash) {
        this.planeCrash.position.set(point.x, point.y);
      }
    }
  }

  public resetAnimation() {
    console.log("reseting everything");
    this.gameState = "PREPARING";
    this.currentLineColor = "rgba(41, 98, 255, 1)";

    this.animationProgress = 0;

    if (this.planeSpine && this.bezierCords.length > 0 && this.planeCrash) {
      const startPoint = this.bezierCords[0];

      // Reset football position & rotation
      this.planeSpine.visible = true;
      this.planeSpine.position.set(startPoint.x, startPoint.y);
      this.planeCrash.position.set(startPoint.x, startPoint.y);
      this.planeSpine.rotation = Math.PI / 2;

      // Reset fire sprite position to be behind football
    }

    this.app.ticker.remove(this.updateBezierCurveRef);

    this.bezierGraphics.clear();
  }
  // for linr animation part

  // for multiplier text
  private updateMultiplier = () => {
    if (!this.multiplierRunning) return;

    const dt = this.app.ticker.deltaMS / 1000;

    // how much to increase this frame
    const increment = this.multiplierSpeed * dt;

    this.multiplierValue += increment;

    // clamp to target
    if (this.multiplierValue >= this.multiplierTarget) {
      this.multiplierValue = this.multiplierTarget;
      this.stopMultiplierAnimation();

      setTimeout(() => {
        this.startTimer();
      }, 2500);
    }

    this.multiplierText.text = this.multiplierValue.toFixed(2) + "x";
  };

  private getCurrentMultiplierValue() {
    return this.multiplierValue;
  }

  private startMultiplierAnimation() {
    this.multiplierRunning = true;
    this.startAnimation();
    this.app.ticker.add(this.updateMultiplier);
  }

  private stopMultiplierAnimation() {
    this.multiplierRunning = false;
    this.crashedText.visible = true;
    this.resetTimer();
    this.crashAnimation();
    this.app.ticker.remove(this.updateMultiplier);
  }

  private resetMultiplier() {
    this.multiplierValue = 1.0;
    this.multiplierText.text = this.multiplierValue.toFixed(2) + "x";
    this.multiplierText.visible = false;
    this.crashedText.visible = false;
  }
  // for multiplier text

  public onResize = () => {
    this.generateBezierCurve();

    this.bezierGraphics.clear();

    // Force redraw the Bezier curve, even if the animation is complete
    if (this.bezierCords.length > 0) {
      const progressIndex = Math.floor(
        this.animationProgress * (this.bezierCords.length - 1)
      );

      // Redraw the curve up to the current progress
      for (let i = 0; i <= progressIndex; i++) {
        const t = i / (this.bezierCords.length - 1);
        const color = this.getGradientColor(t);
        const strokeWidth = this.interpolateStrokeWidth(t);

        this.bezierGraphics.lineStyle(strokeWidth, color, 1);

        const currentPoint = this.bezierCords[i];
        const nextPoint = this.bezierCords[i + 1];

        if (i === 0) {
          this.bezierGraphics.moveTo(currentPoint.x, currentPoint.y);
        }

        if (nextPoint) {
          this.bezierGraphics.lineTo(nextPoint.x, nextPoint.y);
        }
      }

      this.updateFootballPosition(progressIndex);
    }

    this.multiplierText.x =
      this.app.screen.width / 2 - this.multiplierText.width / 2;
    this.multiplierText.y =
      this.app.screen.height / 2 - this.multiplierText.height;

    // this.placeBetTimer.anchor.set(0.5);
    this.placeBetTimer.x =
      this.app.screen.width / 2 - this.placeBetTimer.width / 2;
    this.placeBetTimer.y =
      this.app.screen.height / 2 - this.placeBetTimer.height;

    this.crashedText.x = this.app.screen.width / 2 - this.crashedText.width / 2;
    this.crashedText.y =
      this.app.screen.height / 2 -
      this.crashedText.height -
      this.multiplierText.height;

    this.cashoutButton.x =
      this.app.screen.width / 2 - this.cashoutButton.width / 2;
    this.cashoutButton.y = this.app.screen.height - 80;

    this.cashoutMessage.anchor.set(0.5, 0);
    this.cashoutMessage.x = this.app.screen.width / 2;

    this.background.width = this.app.screen.width;
    this.background.height = this.app.screen.height;
  };

  //   --- for timer section part ---
  public startTimer() {
    if (this.timerRunning) return;
    this.placeBetTimer.visible = true;
    this.planeSpine.visible = true;
    this.resetMultiplier();
    this.resetAnimation();
    this.timerRunning = true;
    if (this.cashoutMessage) {
      this.cashoutMessage.text = "Cashout Point";
    }
    this.app.ticker.add(this.updateTimer);
  }

  public stopTimer() {
    this.timerRunning = false;
    this.app.ticker.remove(this.updateTimer);
  }

  public resetTimer() {
    this.stopTimer();
    this.timerElapsed = 0;
    this.cashoutDone = false;
    this.placeBetTimer.text = this.timerDuration.toString();
  }

  private updateTimer = () => {
    if (!this.timerRunning) return;

    this.timerElapsed += this.app.ticker.deltaMS / 1000;

    const remaining = Math.max(0, this.timerDuration - this.timerElapsed);

    this.placeBetTimer.text = remaining.toFixed(0);

    if (this.timerElapsed >= this.timerDuration) {
      this.stopTimer();
      const randomValueMult = getRandomTwoDecimal();
      this.placeBetTimer.visible = false;
      this.multiplierText.visible = true;

      this.multiplierTarget = randomValueMult;
      this.startMultiplierAnimation();
      console.log("Timer completed. Random Multiplier:", randomValueMult);
    }
  };
  //   --- for timer section part ---

  //   --- all utils function which is ues for creating bezier curve line ---
  public generateBezierCurve() {
    const startX = 30;
    const startY = this.app.screen.height - 100;
    const endX = this.app.screen.width - 50;
    const endY = 100;

    this.bezierCords = [];
    const steps = 100; // Number of points along the curve

    for (let t = 0; t <= 1; t += 1 / steps) {
      const x = this.bezierInterpolation(startX, 0.9 * endX, endX, t);
      const y = this.bezierInterpolation(startY, startY, endY, t);
      this.bezierCords.push({ x, y });
    }
  }

  private updateBezierCurve = () => {
    if (this.animationProgress >= 1) {
      this.animationProgress = 1;
      this.app.ticker.remove(this.updateBezierCurveRef); // Use the stored reference
      this.startRotation();
      console.log("....");
      return; // Stop executing further code
    }

    this.bezierGraphics.clear();

    if (this.bezierCords.length === 0) return;

    const progressIndex = Math.floor(
      this.animationProgress * (this.bezierCords.length - 1)
    );

    for (let i = 0; i <= progressIndex; i++) {
      const t = i / (this.bezierCords.length - 1);
      // console.log("t", t);
      const color = this.getGradientColor(t);
      // console.log("color", color);
      this.strokeWidth = this.interpolateStrokeWidth(t);

      const alpha = Math.min(0.2 + t * 0.8, 1); // Starts at 0.2, reaches full 1

      this.bezierGraphics.lineStyle(this.strokeWidth, color, alpha);

      const currentPoint = this.bezierCords[i];
      const nextPoint = this.bezierCords[i + 1];

      if (i === 0) {
        this.bezierGraphics.moveTo(currentPoint.x, currentPoint.y);
      }

      if (nextPoint) {
        this.bezierGraphics.lineTo(nextPoint.x, nextPoint.y);
      }
    }

    this.updateFootballPosition(progressIndex);

    // Increment animation progress
    const dt = this.app.ticker.deltaMS / 1000;
    this.animationProgress += dt / this.animationDuration;

    // this.animationProgress += this.animationSpeed;
  };

  private getGradientColor(t: number): string {
    if (this.currentLineColor) return this.currentLineColor; // Use updated color
    const colorStops = this.gradientColors.length - 1;
    const stopIndex = Math.min(Math.floor(t * colorStops), colorStops - 1);
    const stopT = t * colorStops - stopIndex;

    const startColor = this.gradientColors[stopIndex];
    const endColor = this.gradientColors[stopIndex + 1];

    return this.interpolateColor(startColor, endColor, stopT);
  }

  private interpolateStrokeWidth(t: number): number {
    const minWidth = 1.3; // Starting stroke width (smaller)
    const maxWidth = 2 * this.lineSize.width; // Full stroke width
    return minWidth + (maxWidth - minWidth) * t; // Linear interpolation
  }

  private interpolateColor(color1: string, color2: string, t: number): string {
    const c1 = this.parseColor(color1);
    const c2 = this.parseColor(color2);

    const r = Math.round(c1.r + (c2.r - c1.r) * t);
    const g = Math.round(c1.g + (c2.g - c1.g) * t);
    const b = Math.round(c1.b + (c2.b - c1.b) * t);
    const a = c1.a + (c2.a - c1.a) * t;

    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  private parseColor(color: string): {
    r: number;
    g: number;
    b: number;
    a: number;
  } {
    if (!color) {
      console.warn("Invalid color string:", color);
      return { r: 0, g: 0, b: 0, a: 1 }; // Fallback to black
    }

    const match = color.match(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/);
    if (!match) {
      console.warn("Invalid color format:", color);
      return { r: 0, g: 0, b: 0, a: 1 }; // Fallback to black
    }

    return {
      r: parseInt(match[1], 10),
      g: parseInt(match[2], 10),
      b: parseInt(match[3], 10),
      a: parseFloat(match[4]),
    };
  }

  private bezierInterpolation(
    p0: number,
    p1: number,
    p2: number,
    t: number
  ): number {
    return (1 - t) * (1 - t) * p0 + 2 * (1 - t) * t * p1 + t * t * p2;
  }
}
