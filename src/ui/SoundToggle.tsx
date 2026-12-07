import { useState } from 'react'
import { drone } from '../audio/drone'
import { Magnetic } from './Magnetic'

export function SoundToggle() {
  const [on, setOn] = useState(false)
  return (
    <Magnetic
      className={`sound ${on ? 'is-on' : ''}`}
      ariaLabel="Ambient sound"
      ariaPressed={on}
      strength={0.5}
      onClick={async () => setOn(await drone.toggle())}
    >
      <span className="wave" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} style={{ animationDelay: `${i * -0.19}s` }} />
        ))}
      </span>
      <span className="mono sound-label" aria-hidden="true">{on ? 'Sound on' : 'Sound off'}</span>
    </Magnetic>
  )
}
