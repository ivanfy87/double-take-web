# Double Take Web Build Notes

## Source files reviewed

Primary source used:

- `DoubleTake_v1_02`

Useful app files:

- `ViewModels/ActorSearchViewModel.swift`
- `Services/IMDBService.swift`
- `Views/SearchView.swift`
- `Views/ResultsView.swift`
- `Views/MovieDetailView.swift`
- `Views/CommonMediaSectionsView.swift`
- `Views/ScrollableMovieSection.swift`
- `Models/Actor.swift`
- `Models/Movie.swift`
- `Models/MediaSection.swift`
- launch screen and app icon assets

## Old app behaviour carried across

- Two-person actor search
- TMDb person search filtered to acting department
- Fetching combined credits for both actors
- Matching media by TMDb ID
- Splitting matches into Movie, TV Show, and Upcoming
- Filtering out common talk-show/awards-show noise from TV results
- Sorting by newest year first, then higher rating
- Detail modal/page concept
- Familiar Faces / popular actors rail

## Old app behaviour removed

- Authentication
- Firebase storage
- Profile images and screen names
- Recently viewed movies
- Recently searched pairs
- Favourites
- Settings page
- Help/disclaimer screens
- Trivia CSV and quiz flow

## Architecture chosen

This first version uses:

- React frontend
- Express backend
- Vite middleware for local development
- `/api/*` routes as a safe proxy to TMDb

Reason: the old app stored the TMDb API key directly in the Swift service. For a public webpage, the key should not be exposed in frontend JavaScript.
