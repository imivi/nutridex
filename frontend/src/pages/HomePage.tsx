import { Link } from 'wouter'
import './HomePage.css'

export function HomePage() {
  return (
    <div className="hp-container">
      {/* 1. Hero Section */}
      <section className="hp-hero">
        <div className="hp-pill-badge">
          <span className="hp-sparkle-icon">✨</span>
          <span>Effortless Nutrition &amp; Weight Tracking</span>
        </div>

        <h1 className="hp-hero-title">
          Log food naturally.{' '}
          <span className="hp-gradient-text">Track macros instantly.</span>
        </h1>

        <p className="hp-hero-subtitle">
          Type meals in plain language. Nutridex breaks down calories, macros,
          and smoothed weight trends in real time.
        </p>

        <div className="hp-cta-group">
          <Link href="/login" className="hp-primary-cta">
            Get Started — Sign In ➔
          </Link>
        </div>

        <div className="hp-feature-chips">
          <span className="hp-chip">⚡ Natural text parser</span>
          <span className="hp-chip">🎯 Live macro targets</span>
          <span className="hp-chip">📈 SES trend smoothing</span>
          <span className="hp-chip">⚖️ Smart clothing offsets</span>
        </div>
      </section>

      {/* 2. Visual Interactive App Mockup Showcase */}
      <section className="hp-showcase-wrapper" aria-label="Nutridex preview">
        <div className="hp-mockup-window">
          <div className="hp-window-header">
            <div className="hp-window-dots">
              <span className="hp-dot-red" />
              <span className="hp-dot-yellow" />
              <span className="hp-dot-green" />
            </div>
            <span className="hp-window-title">nutridex-diary.live</span>
          </div>

          <div className="hp-window-body">
            {/* Interactive simulated typing input */}
            <div className="hp-typing-box">
              <div className="hp-typing-header">
                <span>Natural Food Input</span>
                <span>Auto-saved</span>
              </div>
              <div className="hp-typing-text">
                200g salmon, 150g sweet potatoes, 10g olive oil
                <span className="hp-cursor" />
              </div>

              {/* Detected items pills */}
              <div className="hp-pill-tags-row">
                <span className="hp-food-pill hp-pill-salmon">
                  🐟 200g Salmon • 416 kcal (40g P)
                </span>
                <span className="hp-food-pill hp-pill-potato">
                  🍠 150g Sweet Potatoes • 129 kcal (30g C)
                </span>
                <span className="hp-food-pill hp-pill-oil">
                  🫒 10g Olive Oil • 88 kcal (10g F)
                </span>
              </div>
            </div>

            {/* Live Macro Widgets */}
            <div className="hp-macro-widgets-row">
              <div className="hp-macro-card">
                <div className="hp-macro-card-top">
                  <span className="hp-macro-label">Calories</span>
                  <span className="hp-macro-icon">🔥</span>
                </div>
                <span className="hp-macro-val">633</span>
                <span className="hp-macro-subtext">of 2,200 kcal</span>
                <div className="hp-macro-bar-wrapper">
                  <div
                    className="hp-macro-bar-fill hp-fill-calories"
                    style={{ width: '29%' }}
                  />
                </div>
              </div>

              <div className="hp-macro-card">
                <div className="hp-macro-card-top">
                  <span className="hp-macro-label">Protein</span>
                  <span className="hp-macro-icon">🥩</span>
                </div>
                <span className="hp-macro-val">40.6g</span>
                <span className="hp-macro-subtext">of 160g target</span>
                <div className="hp-macro-bar-wrapper">
                  <div
                    className="hp-macro-bar-fill hp-fill-protein"
                    style={{ width: '25%' }}
                  />
                </div>
              </div>

              <div className="hp-macro-card">
                <div className="hp-macro-card-top">
                  <span className="hp-macro-label">Carbs</span>
                  <span className="hp-macro-icon">🌾</span>
                </div>
                <span className="hp-macro-val">30.2g</span>
                <span className="hp-macro-subtext">of 220g target</span>
                <div className="hp-macro-bar-wrapper">
                  <div
                    className="hp-macro-bar-fill hp-fill-carbs"
                    style={{ width: '14%' }}
                  />
                </div>
              </div>

              <div className="hp-macro-card">
                <div className="hp-macro-card-top">
                  <span className="hp-macro-label">Fats</span>
                  <span className="hp-macro-icon">🥑</span>
                </div>
                <span className="hp-macro-val">36.2g</span>
                <span className="hp-macro-subtext">of 70g target</span>
                <div className="hp-macro-bar-wrapper">
                  <div
                    className="hp-macro-bar-fill hp-fill-fats"
                    style={{ width: '51%' }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Three Graphical Feature Cards */}
      <section className="hp-features-grid">
        {/* Card 1 */}
        <div className="hp-feature-card hp-card-green">
          <div className="hp-icon-box hp-icon-green">📝</div>
          <div className="hp-card-content">
            <h3 className="hp-feature-title">Natural Text Diary</h3>
            <p className="hp-feature-desc">
              No endless menus or clicking through complex forms. Just type what you ate
              with quantities and let Nutridex calculate every nutrient.
            </p>
          </div>
          <div className="hp-card-graphic">
            <div className="hp-pill-tags-row">
              <span className="hp-food-pill hp-pill-salmon">100g oats</span>
              <span className="hp-food-pill hp-pill-potato">1 banana</span>
              <span className="hp-food-pill hp-pill-oil">30g whey</span>
            </div>
          </div>
        </div>

        {/* Card 2 */}
        <div className="hp-feature-card hp-card-purple">
          <div className="hp-icon-box hp-icon-purple">🎯</div>
          <div className="hp-card-content">
            <h3 className="hp-feature-title">Instant Macro Targets</h3>
            <p className="hp-feature-desc">
              Live color-coded macro feedback updates with every keystroke so you always
              know exactly where you stand for calories, protein, carbs, and fats.
            </p>
          </div>
          <div className="hp-card-graphic">
            <div className="hp-macro-bar-wrapper" style={{ height: '8px' }}>
              <div
                className="hp-macro-bar-fill hp-fill-protein"
                style={{ width: '75%' }}
              />
            </div>
          </div>
        </div>

        {/* Card 3 */}
        <div className="hp-feature-card hp-card-orange">
          <div className="hp-icon-box hp-icon-orange">📈</div>
          <div className="hp-card-content">
            <h3 className="hp-feature-title">Smoothed Weight Trends</h3>
            <p className="hp-feature-desc">
              Filter out daily water weight spikes with Single Exponential Smoothing (SES)
              and clothing offsets for an accurate picture of your true progress.
            </p>
          </div>
          <div className="hp-card-graphic">
            <svg
              className="hp-mini-trend-preview"
              viewBox="0 0 200 48"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Scatter points */}
              <circle cx="20" cy="38" r="3.5" fill="#fca5a5" />
              <circle cx="60" cy="28" r="3.5" fill="#fca5a5" />
              <circle cx="100" cy="32" r="3.5" fill="#fca5a5" />
              <circle cx="140" cy="20" r="3.5" fill="#fca5a5" />
              <circle cx="180" cy="14" r="3.5" fill="#fca5a5" />
              {/* Smooth trend curve */}
              <path
                d="M 20 36 Q 60 30, 100 27 T 180 14"
                stroke="#16a34a"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* 4. Bottom Vibrant CTA Banner */}
      <section className="hp-cta-banner">
        <div className="hp-cta-banner-left">
          <h2 className="hp-banner-title">Ready to track your nutrition?</h2>
          <p className="hp-banner-subtitle">
            Sign in to start logging meals naturally and see your live macro totals in seconds.
          </p>
        </div>
        <Link href="/login" className="hp-banner-btn">
          Sign in to Nutridex ➔
        </Link>
      </section>
    </div>
  )
}
