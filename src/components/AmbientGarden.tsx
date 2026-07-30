import { useMemo, type CSSProperties } from "react";
import { FLOWER_SPRITES } from "../lib/flowers";

type Drifter = {
  left: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  dx: number;
  spin: number;
  sprite: number;
};

type Mote = {
  left: number;
  top: number;
  size: number;
  duration: number;
  delay: number;
};

/**
 * A quiet night garden behind the start card: soft moss-gold glows,
 * flower sprites drifting upward like pollen, and a few fireflies.
 */
export default function AmbientGarden() {
  const { drifters, motes } = useMemo(() => {
    const drifters: Drifter[] = Array.from({ length: 14 }, (_, i) => ({
      left: Math.random() * 96,
      size: 22 + Math.random() * 52,
      duration: 26 + Math.random() * 34,
      delay: -Math.random() * 50,
      opacity: 0.1 + Math.random() * 0.2,
      dx: (Math.random() - 0.5) * 18,
      spin: (Math.random() - 0.5) * 320,
      sprite: i % FLOWER_SPRITES.length,
    }));
    const motes: Mote[] = Array.from({ length: 12 }, () => ({
      left: Math.random() * 98,
      top: Math.random() * 96,
      size: 2 + Math.random() * 2.4,
      duration: 3 + Math.random() * 4.5,
      delay: -Math.random() * 7,
    }));
    return { drifters, motes };
  }, []);

  return (
    <div className="ambient" aria-hidden="true">
      <div className="bloom bloom-a" />
      <div className="bloom bloom-b" />

      {drifters.map((d, i) => (
        <img
          key={`d${i}`}
          className="drift"
          src={FLOWER_SPRITES[d.sprite]}
          alt=""
          style={
            {
              left: `${d.left}%`,
              width: `${d.size}px`,
              animationDuration: `${d.duration}s`,
              animationDelay: `${d.delay}s`,
              "--o": d.opacity,
              "--dx": `${d.dx}vw`,
              "--spin": `${d.spin}deg`,
            } as CSSProperties
          }
        />
      ))}

      {motes.map((m, i) => (
        <span
          key={`m${i}`}
          className="mote"
          style={{
            left: `${m.left}%`,
            top: `${m.top}%`,
            width: `${m.size}px`,
            height: `${m.size}px`,
            animationDuration: `${m.duration}s`,
            animationDelay: `${m.delay}s`,
          }}
        />
      ))}

      <div className="grain" />
      <div className="vignette" />
    </div>
  );
}
