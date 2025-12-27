import "pixi-spine";
import Canvas from "../canvas/canvas";
import "./home.css";

const Home = () => {
  return (
    <div className="game-viewport-wrapper">
      <div className="game-viewport">
        <div className="game-wrapper">
          <div className="game gui-bg-gradiant">
            <Canvas />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
