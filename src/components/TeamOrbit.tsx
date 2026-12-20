import type { CSSProperties } from 'react';

export type TeamMember = {
  name: string;
  role: string;
  image: string;
};

export function TeamOrbit({ ceo, members }: { ceo: TeamMember; members: TeamMember[] }) {
  const count = members.length;

  return (
    <section className="team-section" aria-label="Team">
      <div className="team-ceo">
        <div className="team-ceo__avatar">
          <img
            src={`/images/${ceo.image}-640.webp`}
            alt={ceo.name}
            width={140}
            height={175}
            loading="lazy"
            decoding="async"
          />
        </div>
        <h3 className="team-ceo__name">{ceo.name}</h3>
        <p className="team-ceo__role">{ceo.role}</p>
      </div>

      <div className="team-orbit-stage">
        <ul className="team-orbit" style={{ '--count': count } as CSSProperties}>
          {members.map((person, index) => {
            const angle = (360 / count) * index;
            return (
              <li
                key={person.image}
                className="team-orbit__item"
                style={{ '--angle': `${angle}deg` } as CSSProperties}
              >
                <div className="team-orbit__card">
                  <div className="team-orbit__avatar">
                    <img
                      src={`/images/${person.image}-360.webp`}
                      alt={person.name}
                      width={96}
                      height={120}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <span className="team-orbit__name">{person.name}</span>
                  <span className="team-orbit__role">{person.role}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
