import React, { useEffect, useRef, useState } from 'react';

export type AvatarState = 'idle' | 'focus_input' | 'cover_eyes' | 'peeking' | 'success' | 'error';

interface InteractiveAvatarProps {
  state: AvatarState;
  inputLength?: number;
  size?: number;
}

export const InteractiveAvatar: React.FC<InteractiveAvatarProps> = ({
  state,
  inputLength: _inputLength = 0,
  size = 140,
}) => {
  const avatarRef = useRef<HTMLDivElement>(null);
  const [pupilOffset, setPupilOffset] = useState({ x: 0, y: 0 });

  const isCoveringEyes = state === 'cover_eyes';
  const isPeeking = state === 'peeking';
  const isHappy = state === 'success';
  const isError = state === 'error';

  // Real-time cursor tracking across the entire screen
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!avatarRef.current || isCoveringEyes) return;

      const rect = avatarRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      // Focus tracking slightly around eye level
      const eyeCenterY = rect.top + rect.height * 0.45;

      const deltaX = e.clientX - centerX;
      const deltaY = e.clientY - eyeCenterY;

      const angle = Math.atan2(deltaY, deltaX);
      const distance = Math.hypot(deltaX, deltaY);

      // Max eye pupil movement range is 5.5px
      const maxRadius = 5.5;
      const radius = Math.min(maxRadius, distance / 28);

      setPupilOffset({
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isCoveringEyes]);

  // If focused on an input but mouse hasn't moved recently, also nudge down slightly
  const finalX = pupilOffset.x;
  const finalY = state === 'focus_input' && Math.abs(pupilOffset.y) < 1.5 ? 3 : pupilOffset.y;

  return (
    <div
      ref={avatarRef}
      className={`avatar-circle-wrapper ${state}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="avatar-svg"
      >
        <defs>
          {/* Satoru Gojo's Six Eyes Radiant Cyan/Blue Iris Gradient */}
          <radialGradient id="sixEyesGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f0f9ff" />
            <stop offset="35%" stopColor="#38bdf8" />
            <stop offset="75%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#082f49" />
          </radialGradient>

          {/* Gojo Snow White & Silver Hair Gradient */}
          <linearGradient id="gojoHairWhite" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="60%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>

          {/* Hair Shadow Underlayer */}
          <linearGradient id="gojoHairShadow" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>

          {/* Transparent Specs Slim Silver/Gold Rim */}
          <linearGradient id="gojoGlassesRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="50%" stopColor="#d6684a" />
            <stop offset="100%" stopColor="#e5a958" />
          </linearGradient>

          {/* Crystal Clear Glass Lens Glare */}
          <linearGradient id="glassGlare" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Outer Circular Darkroom Frame */}
        <circle cx="70" cy="70" r="66" fill="#141312" stroke="#d6684a" strokeWidth="2.5" />
        <circle cx="70" cy="70" r="62" stroke="rgba(248, 250, 252, 0.12)" strokeWidth="1" />

        {/* GOJO BACK HAIR SPIKES (Voluminous, wild white/silver silhouette) */}
        <path
          d="M30 52L14 38L28 32L10 18L30 18L22 4L42 12L48 2L64 12L70 1L76 12L92 2L98 12L118 4L110 18L130 18L112 32L126 38L110 52L120 68L106 70"
          fill="url(#gojoHairShadow)"
        />

        {/* High-Collar Jujutsu High Sorcerer Dark Navy/Black Jacket */}
        <ellipse cx="70" cy="132" rx="54" ry="28" fill="#0f1118" stroke="#1e2230" strokeWidth="2" />
        {/* Iconic Standup High Neck Collar */}
        <path
          d="M44 112L58 128L70 134L82 128L96 112L84 102L70 106L56 102Z"
          fill="#161a25"
          stroke="#2d3348"
          strokeWidth="2"
        />
        {/* Silver/Gold Zipper/Collar Button Accent */}
        <circle cx="70" cy="120" r="2.5" fill="#e5a958" />

        {/* Neck */}
        <rect x="61" y="94" width="18" height="18" rx="4" fill="#faeee3" />

        {/* Fair Anime Skin Tone Face / Sharp Jawline */}
        <path
          d="M44 65C44 50 54 42 70 42C86 42 96 50 96 65C96 82 86 98 70 98C54 98 44 82 44 65Z"
          fill="#faeee3"
          stroke="#26221f"
          strokeWidth="2"
        />

        {/* Ears */}
        <ellipse cx="43" cy="68" rx="5" ry="8" fill="#faeee3" stroke="#26221f" strokeWidth="2" />
        <ellipse cx="97" cy="68" rx="5" ry="8" fill="#faeee3" stroke="#26221f" strokeWidth="2" />

        {/* GOJO FRONT SPIKY HAIR (Flowing silver-white locks & sweeping bangs) */}
        <g className="gojo-front-hair">
          {/* Main White Hair Body */}
          <path
            d="M32 50C28 40 36 26 46 20L36 10L54 16L52 4L68 12L74 2L80 12L96 4L94 16L112 10L102 20C112 26 120 40 116 50C110 42 102 36 92 34L90 42L80 32L74 42L68 32L58 42L56 34C46 36 38 42 32 50Z"
            fill="url(#gojoHairWhite)"
            stroke="#94a3b8"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />

          {/* Sweeping Iconic Bangs Framing Face */}
          <path d="M44 38L52 50L58 40L64 54L68 40L74 56L80 42L86 52L92 38" fill="url(#gojoHairWhite)" />
          {/* Hair Lock Shadow Accents */}
          <path d="M48 20L54 16L52 26" fill="#cbd5e1" opacity="0.8" />
          <path d="M68 10L74 6L76 16" fill="#e2e8f0" opacity="0.9" />
          <path d="M90 16L98 12L94 24" fill="#cbd5e1" opacity="0.8" />
          {/* Central Silver Strand */}
          <path d="M66 42L72 54L76 44" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
        </g>

        {/* EYEBROWS (White / Pale Silver) */}
        <path
          d={isError ? "M48 54L58 57" : "M48 55C52 53 56 53 60 54"}
          stroke="#64748b"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d={isError ? "M92 54L82 57" : "M92 55C88 53 84 53 80 54"}
          stroke="#64748b"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* SATORU GOJO'S SIX EYES (Cursor Tracking & Electric Blue) */}
        <g className="six-eyes-group">
          {/* Left Eye Sclera */}
          <ellipse cx="56" cy="66" rx="6.5" ry="7.5" fill="#ffffff" stroke="#334155" strokeWidth="1.2" />
          {/* Left Radiant Iris that tracks mouse cursor */}
          <circle
            cx={56 + finalX}
            cy={66 + finalY}
            r="4.2"
            fill="url(#sixEyesGlow)"
          />
          {/* Inner Pupil */}
          <circle
            cx={56 + finalX}
            cy={66 + finalY}
            r="1.8"
            fill="#0369a1"
          />
          {/* Multi-angle Infinite Catchlight Stars */}
          <circle
            cx={56 + finalX + 1.4}
            cy={66 + finalY - 1.4}
            r="1.3"
            fill="#ffffff"
          />
          <circle
            cx={56 + finalX - 1.3}
            cy={66 + finalY + 1.3}
            r="0.7"
            fill="#ffffff"
          />

          {/* Right Eye Sclera */}
          <ellipse cx="84" cy="66" rx="6.5" ry="7.5" fill="#ffffff" stroke="#334155" strokeWidth="1.2" />
          {/* Right Radiant Iris that tracks mouse cursor */}
          <circle
            cx={84 + finalX}
            cy={66 + finalY}
            r="4.2"
            fill="url(#sixEyesGlow)"
          />
          {/* Inner Pupil */}
          <circle
            cx={84 + finalX}
            cy={66 + finalY}
            r="1.8"
            fill="#0369a1"
          />
          {/* Multi-angle Infinite Catchlight Stars */}
          <circle
            cx={84 + finalX + 1.4}
            cy={66 + finalY - 1.4}
            r="1.3"
            fill="#ffffff"
          />
          <circle
            cx={84 + finalX - 1.3}
            cy={66 + finalY + 1.3}
            r="0.7"
            fill="#ffffff"
          />
        </g>

        {/* GOJO'S SIGNATURE ROUND TRANSPARENT OPTICAL SPECS */}
        <g className="gojo-transparent-specs">
          {/* Slim Wire Bridge */}
          <path
            d="M66 64C68 62.5 72 62.5 74 64"
            stroke="url(#gojoGlassesRim)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Delicate Nose Pads */}
          <ellipse cx="65" cy="67" rx="0.8" ry="1.8" fill="#d6684a" />
          <ellipse cx="75" cy="67" rx="0.8" ry="1.8" fill="#d6684a" />

          {/* Left Round Optical Frame */}
          <circle
            cx="56"
            cy="66"
            r="11"
            fill="url(#glassGlare)"
            stroke="url(#gojoGlassesRim)"
            strokeWidth="2"
          />
          {/* Clear Glass Reflection Glare Streak */}
          <path
            d="M49 61L54 61L50 71"
            stroke="rgba(255, 255, 255, 0.55)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Right Round Optical Frame */}
          <circle
            cx="84"
            cy="66"
            r="11"
            fill="url(#glassGlare)"
            stroke="url(#gojoGlassesRim)"
            strokeWidth="2"
          />
          {/* Clear Glass Reflection Glare Streak */}
          <path
            d="M77 61L82 61L78 71"
            stroke="rgba(255, 255, 255, 0.55)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Side Temples */}
          <path d="M45 64L39 63" stroke="url(#gojoGlassesRim)" strokeWidth="2" strokeLinecap="round" />
          <path d="M95 64L101 63" stroke="url(#gojoGlassesRim)" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Nose */}
        <path d="M69 74L72 77H68" stroke="#d5b39c" strokeWidth="1.6" strokeLinecap="round" />

        {/* MOUTH: Characteristic Gojo Confident Smug Smirk / Playful Grin */}
        {isHappy ? (
          // Satoru Gojo's playful wide open grin
          <g>
            <path
              d="M61 84C65 91 75 91 79 84"
              fill="#9e3a24"
              stroke="#1e2230"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M64 85C67 87 73 87 76 85" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        ) : isError ? (
          // Surprised / "Heh?" expression
          <path
            d="M63 88C67 84 73 84 77 88"
            stroke="#d6684a"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        ) : (
          // Iconic confident side smirk
          <path
            d="M63 85C67 86 73 86 78 82"
            stroke="#1e2230"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )}

        {/* HANDS: Jujutsu Black Sorcerer Uniform Sleeves & Hands (Cover Eyes / Peek Gesture) */}
        {/* Left Hand */}
        <g
          className="avatar-hand left-hand"
          style={{
            transform: isCoveringEyes || isPeeking
              ? 'translate(0px, 0px)'
              : 'translate(-16px, 58px)',
            transition: 'transform 0.38s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        >
          {/* Black Sleeve */}
          <path
            d="M32 98C32 84 44 64 57 64C62 64 66 68 64 74C62 80 54 88 44 98"
            fill="#12151f"
            stroke="#2d3348"
            strokeWidth="2"
          />
          {/* Fair Skin Hand covering left lens */}
          <circle cx="56" cy="66" r="8.5" fill="#faeee3" stroke="#26221f" strokeWidth="1.8" />
          <ellipse cx="53" cy="65" rx="2" ry="3.8" fill="#eed8c5" />
          <ellipse cx="58" cy="63" rx="2" ry="4.2" fill="#eed8c5" />
          <ellipse cx="63" cy="64" rx="2" ry="3.8" fill="#eed8c5" />
        </g>

        {/* Right Hand */}
        <g
          className="avatar-hand right-hand"
          style={{
            transform: isCoveringEyes
              ? 'translate(0px, 0px)'
              : isPeeking
              ? 'translate(10px, 16px) rotate(14deg)' // Slid down to peek through with bright blue Six Eyes!
              : 'translate(16px, 58px)',
            transition: 'transform 0.38s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        >
          {/* Black Sleeve */}
          <path
            d="M108 98C108 84 96 64 83 64C78 64 74 68 76 74C78 80 86 88 96 98"
            fill="#12151f"
            stroke="#2d3348"
            strokeWidth="2"
          />
          {/* Fair Skin Hand covering right lens */}
          <circle cx="84" cy="66" r="8.5" fill="#faeee3" stroke="#26221f" strokeWidth="1.8" />
          <ellipse cx="79" cy="64" rx="2" ry="3.8" fill="#eed8c5" />
          <ellipse cx="84" cy="63" rx="2" ry="4.2" fill="#eed8c5" />
          <ellipse cx="89" cy="65" rx="2" ry="3.8" fill="#eed8c5" />
        </g>
      </svg>
    </div>
  );
};
