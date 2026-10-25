# Nutridex

Nutridex is an app that lets users log foods they eat and display information on their calories and nutrients.

Each food must be weighed and entered in natural language. For example (for any given day):

`
100g potatoes, 130 grams of pasta, chocolate 12g
`

## Architecture

### Usage flow

Users select the day (defaults to the current day) and enter the logged food into a textbox.

The webpage displays the total calories for the day, and the calorie breakdown for each food.

The client parses the entered text using `parse-ingredient` and sends it to the server (with a debounce timer). The server saves the parsed foods and returns the foods with calories and nutrient data. This is done only after the user has stopped typing for 1 second to avoid stacking API calls.

The frontend uses axios and react query (tanstack query).

### Database schema

Tables: user, food, logged_foods, logged_food.

- **user** columns: id, username, password_hash, is_admin, created_at, modified_at
- **food** columns: id, description, calories_100g, carbs_100g, protein_100g, fats_100g, fiber_100g, created_at, modified_at, user_id
- **logged_foods**: day, raw_text, created_at, modified_at, user_id
- **logged_food**: day, food_id?, grams, user_id

- fields with '?' are nullable
- Days are stored as strings (TEXT) as YYYY-MM-DD format.
- Ignore foreign keys for now.
- When a day's foods are updated by the user, all corresponding logged_food entries are replaced. It's a transaction where all day's entries are deleted and re-inserted.

### Authentication

Users login using HTTPBasic auth.

The backend hashes the passwords using bcrypt and stores the hash in sqlite db.

The frontend stores the credentials in-memory and automatically sends them with every request.