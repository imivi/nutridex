<p align="center">
  <img src="frontend/public/clover.svg" alt="Nutridex Logo" width="84" />
</p>

<h1 align="center">Nutridex</h1>

<p align="center">
  Log what you eat in natural language and track your calories, macronutrients, and weight trends.
</p>

Each food must be weighed and entered in natural language. For example (for any given day):

```
100g potatoes, 130 grams of pasta, chocolate 12g
```

## Demo & Screenshots

### Demo Video

<video src="https://github.com/imivi/nutridex/raw/main/docs/video.mp4" controls width="100%">
  <a href="https://github.com/imivi/nutridex/blob/main/docs/video.mp4">Watch Demo Video</a>
</video>

### Screenshots

| Food Diary | Statistics |
| :---: | :---: |
| ![Food Diary](docs/log.png) | ![Statistics](docs/stats.png) |

| Foods Catalog | Weight Tracking |
| :---: | :---: |
| ![Foods Catalog](docs/foods.png) | ![Weight Tracking](docs/weight.png) |

## Architecture

### Usage flow

Users select the day (defaults to the current day) and enter the logged food into a textbox.

The webpage displays the total calories for the day, and the calorie breakdown for each food.

The client parses the entered text using `parse-ingredient` and sends it to the server (with a debounce timer). The server saves the parsed foods and returns the foods with calories and nutrient data. This is done only after the user has stopped typing for 1 second to avoid stacking API calls.

The application supports fuzzy matching: if the user enters "10g potato", the server finds similar matching foods, for example ["cooked potato", "potato chips", "mashed potatoes"] and selects the best match. Because the database may contains thousands of foods, this is handled on the server. This fuzzy matching is done only to provide the user with options; if the user does not select any suggestion, the first (best) match is automatically selected.

The frontend uses axios and react query (tanstack query).

### Database schema

Tables: user, session, food, logged_foods, logged_food, weight, target.

- **user** columns: id, username, password_hash, is_admin, created_at, modified_at
- **session** columns: id, user_id, created_at, expires_at
- **food** columns: id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
- **logged_foods**: day, raw_text, created_at, modified_at, user_id
- **logged_food**: day, food_id?, grams, user_id
- **weight**: id, day, weight_kg, created_at, user_id
- **target**: id, calories?, protein?, carbs?, fats?, fiber?, created_at, modified_at, user_id

- fields with '?' are nullable
- Days are stored as strings (TEXT) as YYYY-MM-DD format.
- Foreign keys are enforced (`PRAGMA foreign_keys = ON;`): `user_id` columns reference `user(id)` with `ON DELETE CASCADE`; `logged_food.food_id` references `food(id)` with `ON DELETE SET NULL`.
- When a day's foods are updated by the user, all corresponding logged_food entries are replaced. It's a transaction where all day's entries are deleted and re-inserted.

### Authentication

Users authenticate using server-side session cookies:

- Passwords are verified on login using `bcrypt`.
- Upon successful authentication, the server creates a cryptographically secure session in the SQLite `session` table and issues an `HttpOnly`, `SameSite=Lax` cookie (`session_id`).
- Subsequent requests authenticate via this session cookie in sub-millisecond database lookups without repeating bcrypt hashing.
- The frontend maintains session persistence across browser refreshes via an initial `/users/me` check, and uses Axios with `withCredentials: true`.
- Logging out (`POST /users/logout`) invalidates the session in the database and clears the cookie.

### Weight logging and display

Users can log their weight, even multiple times per day.

#### Trend Calculation: Exponential Smoothing

The application displays a scatter plot with logged weights and a curved trend line using Single Exponential Smoothing (SES).

$$S_t = \alpha \cdot Y_t + (1 - \alpha) \cdot S_{t-1}$$

* $S_t$ is today's calculated trend weight.
* $Y_t$ is the actual scale reading today.
* $S_{t-1}$ is the previous trend weight.
* $\alpha$ is the smoothing constant (often set around **0.1** in weight tracking applications, effectively shifting the trend ~10% toward the daily measurement).

Because people do not always weigh in at uniform 24-hour intervals, adjust the smoothing parameter $\alpha$ dynamically as a function of elapsed time ($\Delta t$) between entries to handle missing days accurately.

#### Trend projection (weight prediction)

To forecast future values or project goal dates, deliberately **do not project from raw daily measurements**. Instead, project from the **smoothed trend line** to avoid erratic date jumps caused by random daily spikes.

1. **Window Selection:** The app selects a recent evaluation window of trend points (e.g., the last 7 to 30 days).
2. **Rate of Change (Slope):** It fits an Ordinary Least Squares (OLS) **simple linear regression** over the recent smoothed trend points:

$$\text{Slope } (m) = \frac{n \sum (x y) - \sum x \sum y}{n \sum x^2 - (\sum x)^2}$$

Here, $m$ represents your current loss or gain rate (e.g., $-0.2\text{ kg/day}$).
3. **Linear Extrapolation:**
* **Next Value:** $\hat{Y}_{t+k} = S_t + (m \times k)$
* **Days to Goal:** $\text{Days} = \frac{\text{Current Trend} - \text{Goal Weight}}{\vert{}m\vert{}}$

## Running with Docker

Run both frontend and backend with a single command using Docker Compose:

```bash
docker compose up --build
```

- **Frontend:** http://localhost:3000 (proxies `/api` to backend)
- **Backend API & Swagger Docs:** http://localhost:3000/api/docs
- **Default Test Users:**
  - `admin` / password from `.env` (`DEFAULT_ADMIN_PASSWORD`)
  - `user1` / `password123` (dev mode only)
  - `user2` / `password123` (dev mode only)

The SQLite database persists in the named Docker volume `nutridex-data` under `/app/data`.

### Production VPS Deployment with Host Nginx

In production, the host VPS Nginx handles HTTPS/SSL and routes requests to `127.0.0.1:3000`.

1. Copy `.env.example` to `.env` and configure:
   ```bash
   cp .env.example .env
   ```
   Set:
   ```env
   ENV=production
   DEFAULT_ADMIN_PASSWORD=your_strong_password_here
   ```

2. Configure your host Nginx server block:
   ```nginx
   server {
       server_name nutridex.yourdomain.com;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```

3. Launch containers:
   ```bash
   docker compose up -d --build
   ```