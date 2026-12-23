# Grocery App

A shared grocery list, recipe collection, meal planner, and shopping history built with React, Vite, Tailwind CSS, and Firebase.

## Features

- Real-time shared shopping list
- Smart recently bought suggestions
- Remembered categories for recurring products
- Conservative semantic duplicate matching and automatic merging
- Recipe ingredient consolidation
- Recipe collection and four-day meal planning
- Shopping history and purchase analytics

## Local development

```sh
npm install
npm run dev
```

Create a `.env.local` file when using a different Firebase project. The supported variables are listed in `.env.example`.

## Verification

```sh
npm test
npm run lint
npm run build
```

## Continue in Codex from an iPad

The project must be pushed to a GitHub repository before it can be used in a Codex Cloud environment.

1. Create or connect a GitHub repository for this folder on a computer.
2. Commit and push the project.
3. In Codex on the web or desktop, create and publish a cloud environment for that repository.
4. On the iPad, open Codex, select the published environment, and start or continue tasks.

Do not rely on an uncommitted local folder as the only copy of the project.

## Household access rollout

Google sign-in is available with `VITE_GROCERY_HOUSEHOLD_AUTH=true`. The app uses the existing Firestore document paths, so switching sign-in methods does not require moving recipes or grocery data. Use the same app namespace as the existing deployment.

1. In the production Firebase project, review and retain the current rules. Check for other apps that use the database. The example rules in this repository cover the grocery app's four collections, so preserve any unrelated production rules during integration and remove any overlapping broad grants on the grocery paths.
2. Back up the Firestore data and verify the backup before any production change. Preserve shopping items, recipes, meals, and purchase events.
3. In a separate Firebase project, enable Google sign-in and authorize the test app domain. Test with sample data. Seed one membership document per approved Google account under `artifacts/{appId}/members/{firebaseUid}` using administrator access. The document may be empty. The default namespace is `default-app-id` unless the host supplies `__app_id`.
4. Exercise reads and writes to all four collections as both adults, a signed-in non-member, an anonymous user, and a signed-out user. The two household accounts should share data. Other users should be denied. Check that clients cannot list or write membership records, and that membership in one app namespace does not grant data access in another.
5. Enable Google sign-in in production, authorize the production domain, and provision both membership documents. Verify both Google accounts using the opt-in app alongside the existing deployment. Coordinate deployment of the updated rules and the opt-in app after staging checks pass, then confirm production access for both household accounts and denial for outsiders. Retire anonymous sign-in after verifying that no other app in the Firebase project needs it.
