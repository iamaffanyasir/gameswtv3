import { useRef } from 'react';

export default function VideoCarousel({ items }) {
  const scroller = useRef(null);

  const scroll = (direction = 'right') => {
    const el = scroller.current;
    if (!el) return;
    const amount = el.clientWidth * 0.8;
    el.scrollBy({ left: direction === 'right' ? amount : -amount, behavior: 'smooth' });
  };

  return (
    <section className="section" aria-labelledby="preview-heading">
      <div className="section__header">
        <div>
          <p className="eyebrow">Gameplay previews</p>
          <h2 id="preview-heading">Watch the store in motion</h2>
        </div>
        <p className="section__copy">
          A carousel of short gameplay previews to help organizers understand each game before purchase.
        </p>
      </div>

      <div className="carousel-wrap">
        <button className="carousel-button carousel-button--left" onClick={() => scroll('left')} aria-label="Previous">
          ‹
        </button>

        <div className="carousel" ref={scroller} aria-label="Gameplay video previews">
          {items.map((item) => (
            <article key={item.title} className="carousel-card">
              <video className="carousel-card__video" autoPlay muted loop playsInline preload="metadata">
                <source src={item.src} type="video/mp4" />
              </video>
              <div className="carousel-card__overlay">
                <span className="pill">{item.tag}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            </article>
          ))}
        </div>

        <button className="carousel-button carousel-button--right" onClick={() => scroll('right')} aria-label="Next">
          ›
        </button>
      </div>
    </section>
  );
}