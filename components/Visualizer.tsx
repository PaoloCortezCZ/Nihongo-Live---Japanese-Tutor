
import React from 'react';

interface VisualizerProps {
  frequencies: number[]; // Array of 0-1 values representing frequency magnitudes
  isActive: boolean;
}

const Visualizer: React.FC<VisualizerProps> = ({ frequencies, isActive }) => {
  // We want a symmetrical wave. If we have N input points, we map them to 2N-1 bars (mirrored around center).
  // Assuming frequencies has ~7 points from the hook.
  
  // Mirror the data: [0, 1, 2] -> [0, 1, 2, 1, 0]
  // We'll use the incoming array as the "right half" (including center) and mirror it.
  
  // Create a display array. 
  // If frequencies is empty or inactive, show flat line.
  // We ensure the idle array has the same length as the active array (7 items mirrored = 13 items)
  // frequencies (7 items) -> slice().reverse() (7 items) + slice(1) (6 items) = 13 items
  const displayData = isActive && frequencies.length > 0 
    ? [...frequencies.slice().reverse(), ...frequencies.slice(1)]
    : new Array(13).fill(0.02); // Default idle state matching the count

  return (
    <div className="flex items-center justify-center gap-[4px] h-16">
      {displayData.map((magnitude, i) => {
        // Calculate height
        // Base height 8px, max height 56px
        // Boost magnitude slightly to make it look responsive even at lower volumes
        const boostedMag = Math.min(1, magnitude * 1.5); 
        const height = isActive 
          ? Math.max(8, boostedMag * 56) 
          : 6; 
          
        return (
          <div
            key={i}
            className={`w-2 rounded-full transition-all duration-75 ease-in-out ${
              isActive ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]' : 'bg-slate-300'
            }`}
            style={{
              height: `${height}px`,
              opacity: isActive ? 0.6 + (boostedMag * 0.4) : 0.5,
              transform: isActive ? 'scaleY(1)' : 'scaleY(0.8)',
            }}
          />
        );
      })}
    </div>
  );
};

export default Visualizer;
