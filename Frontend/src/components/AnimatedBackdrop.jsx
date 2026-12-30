import React from "react";

const AnimatedBackdrop = () => (
  <div
    aria-hidden="true"
    className="absolute inset-0 bg-[linear-gradient(120deg,#000,#1a0533,#000,#03261a,#000)] bg-[length:400%_400%] motion-safe:animate-[gradientShift_15s_ease_infinite]"
  />
);

export default AnimatedBackdrop;