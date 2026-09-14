CREATE TABLE IF NOT EXISTS cached_recommendations (
  user_id INT NOT NULL,
  movie_title VARCHAR(255) NOT NULL,
  reason TEXT,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, movie_title)
);
