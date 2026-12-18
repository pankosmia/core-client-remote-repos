# Pankosmia core workspace client

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

It expects to be served by the Pankosmia server, so you need to `npm run build`. (Please do not add CORS to the server, _again_).

See the Pankosmia Server README for more information.

Select one or more searchable collections to browse their Door43 repositories.
The collection search finds Door43 users and organizations after two characters.
Repositories for selected collections are loaded through the Pankosmia server
and displayed without an additional client-side limit. The server endpoints
determine how many repositories they return.
With no collection selected, the dialog initially shows Door43 repositories
ordered by stars. The `tc-ready` chip restricts the search to that topic.
Entering at least two characters searches
Door43 after a short typing pause; additional pages load automatically when
scrolling near the end of the list.

The "My updates" chip checks downloaded Door43 resources for newer releases
when selected and shows matching resources regardless of the current search
page. The other filters also apply to this list.
Use the check updates button to show update actions beneath the resources.

## Code structure

- `src/DownloadRepos.jsx` manages the download dialog and download state.
- `src/resources/` displays and searches the resource list.
- `src/SelectResourcesHeader.jsx` and `src/filters/` implement the filters.
- `src/door43/` contains the API, owner search, repository mapping and
  download operations.
