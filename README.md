# North Star Bakery

A four page website for a fictional neighborhood bakery. Built for
Introduction to Web Development at Sophia Learning.

## Pages

| File | Page |
|---|---|
| `index.html` | Home: welcome, featured item, hours, location |
| `products.html` | Breads, pastries, and cakes with price tables |
| `about.html` | Story, ingredients, staff, community work |
| `contact.html` | Pre-order form, address, opening hours |

## Built with

- Semantic HTML5: header, nav, main, section, figure, table, form
- One external stylesheet, `css/styles.css`
- Mobile first layout with Flexbox
- Two media queries, at 700px and 1000px
- Four colors and two font families
- `js/main.js` for the pre-order basket, form validation, and saved details

## Interactive feature

The products page has an **Add** button beside every price. The basket keeps
a running count in the header, opens a dialog with quantity controls and a
line price, and carries the list to the contact page, where the order is
written into the message field. Prices are estimates based on the smallest
size, because the printed menu lists ranges.

## Validation

The contact form checks the name, email, phone, request type, pickup date,
and order text. The pickup date needs two days notice. Each error appears
under its own field, the first invalid field takes focus, and everything the
customer typed stays in place.

## Storage

- `northstar_basket_v1` keeps an array of `{ id, quantity }` entries.
- `northstar_customer_v1` keeps the name, email, and phone after a submit.

Both use `localStorage`, so a reload or a return visit keeps the basket and
fills the contact form again.

## Run it locally

Open `index.html` in a browser. No build step and no server are needed.

If you prefer a local server:

```
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy with GitHub Pages

1. Push this folder to a public repository.
2. Open Settings, then Pages.
3. Under Source, choose Deploy from a branch.
4. Pick the `main` branch and the `/ (root)` folder, then save.
5. The site appears at `https://USERNAME.github.io/REPOSITORY-NAME/`.

## Accessibility

- Skip link on every page
- Visible focus outline on all interactive elements
- Alt text that describes the photo, not the file name
- Labels connected to every form control with `for` and `id`
- Fallback text inside the audio element

## Note

All content, prices, names, and addresses are written for this class
project. The bakery and its staff are not real.
