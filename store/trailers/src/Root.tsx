import { Composition } from "remotion";
import { GAMES, FPS, LEN } from "./games";
import { Trailer } from "./Trailer";

export const Root = () => (
  <>
    {GAMES.flatMap(g => [
      <Composition key={g.id + "-v"} id={`${g.id}-vertical`} component={Trailer} defaultProps={{ gameId: g.id, wide: false }} durationInFrames={LEN * FPS} fps={FPS} width={1080} height={1920} />,
      <Composition key={g.id + "-w"} id={`${g.id}-wide`} component={Trailer} defaultProps={{ gameId: g.id, wide: true }} durationInFrames={LEN * FPS} fps={FPS} width={1920} height={1080} />,
    ])}
  </>
);
