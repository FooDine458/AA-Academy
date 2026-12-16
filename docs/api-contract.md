# API contract

Source of truth for every endpoint between `frontend/` and `backend/`. Written in T0.10 (v0) and T4.1 (v1); approved by both in a PR.

## Conventions

- Base path: `/api`
- Status of each endpoint: `draft`, `agreed` or `ready` (frontend uses MSW mocks until `ready`).

## Endpoint template

```
### METHOD /api/path
Status: draft
Auth: public | student | coordinator | admin
Request: params, query, body
Response: 200 shape
Errors: code and meaning
```

## Endpoints

None yet (T0.10).
