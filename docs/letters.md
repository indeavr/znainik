# Letters about new articles

Izvor keeps no list of its own. Everyone who signs up here joins the one list of
Azaira, and every letter leaves from Azaira's campaign center through Resend, so
an unsubscribe anywhere counts everywhere.

## Signing up

1. The form (`components/Newsletter.tsx`, on the home page and after an article)
   posts to `/api/subscribe`. It checks the address and that its domain takes
   mail, limits tries per visitor and forwards `{ email, source }` to
   `POST /email/izvor-letters` of the Azaira API.
2. The API stores the address, adds it to the audience in Resend and sends a short
   welcome. Someone who had unsubscribed is asked first and joins only through
   the link in that letter.
3. The answer is the same for a new, a known and a stopped address, so the form
   tells nobody who is on the list.

The welcome letter's subject and its pause are in Azaira: `/kampanii`, „Серии“,
„Извор“.

## Telling people about an article

`/pisma` is for admins (role `ADMIN` or `SUPER_ADMIN` in Azaira). An admin who
has signed in also sees „Прати по имейл“ under each article's title.

1. Opening an article there starts a draft written from its title, summary and
   cover: `lib/letters/article-letter.ts`.
2. „Прати ми проба“ sends it to the admin's own address only.
3. „Събери списъка“ gathers everyone with consent, without those who unsubscribed.
4. Nothing leaves until the admin types the exact number of people.

`/api/letters` only passes these steps to the campaign API with the admin's own
token. The API checks the role on every call; the flag in the browser only shows
the buttons. Addresses of other people never reach the browser.

A campaign is tied to its article by its name, „Извор: <title> (<slug>)“. Rename
it in the campaign center and `/pisma` no longer knows which article it was for.

## Trying it locally

`GC_API_URL` points both to another API (`docs/authentication.md`). The default
for local work is Azaira's staging, which has its own list.
