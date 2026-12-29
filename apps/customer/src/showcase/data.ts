import placeAerial from './assets/place-aerial.webp'
import placeFront from './assets/place-front.webp'
import food0 from './assets/food-burger.webp'
import deep0 from './assets/food-burger-height.png'
import thumb0 from './assets/thumb-burger.webp'
import food1 from './assets/food-sandwich.webp'
import deep1 from './assets/food-sandwich-height.png'
import thumb1 from './assets/thumb-sandwich.webp'
import food2 from './assets/food-pizza.webp'
import deep2 from './assets/food-pizza-height.png'
import thumb2 from './assets/thumb-pizza.webp'
import food3 from './assets/food-roll.webp'
import deep3 from './assets/food-roll-height.png'
import thumb3 from './assets/thumb-roll.webp'
import food4 from './assets/food-drink.webp'
import deep4 from './assets/food-drink-height.png'
import thumb4 from './assets/thumb-drink.webp'
import food5 from './assets/food-chowmein.webp'
import deep5 from './assets/food-chowmein-height.png'
import thumb5 from './assets/thumb-chowmein.webp'
import ring_orange from './assets/ring-orange.webp'
import ring_mango from './assets/ring-mango.webp'
import ring_strawberry from './assets/ring-strawberry.webp'
import ring_coffee from './assets/ring-coffee.webp'
import bits_coffee from './assets/bits-coffee.webp'
import relief_coffee from './assets/bits-coffee-height.png'
import bits_food from './assets/bits-food.webp'
import relief_food from './assets/bits-food-height.png'

export interface Theme {
  /** Middle and edge of the background. */
  mid: string
  edge: string
  /** The big letters: lit face, and the side that falls into shade. */
  word: string
  shade: string
  /** Text on this background, and a quieter version of it. */
  ink: string
  soft: string
  line: string
  /** Main button. */
  button: string
  onButton: string
  /** The liquid that floods the page: its body and the lighter ribbon in it. */
  liquid: string
  ribbon: string
}

export interface Drink {
  id: string; word: string; name: string; slug: string; about: string; taste: string; inside: string[]
  /** Shown until the real price arrives from the server. */
  price: number
  drift: number
  theme: Theme
  art: { cup: string; deep: string; thumb: string; ring: string; bits: string; relief: string }
}

export const DRINKS: Drink[] = [
  { id: 'burger', word: 'BURGER', name: 'Classic Beef Burger', slug: 'classic-beef-burger', price: 650, about: 'A juicy beef patty with melted cheese, crisp lettuce and tomato.', taste: 'Stacked high, grilled to order and served hot.', inside: ['Beef patty', 'Cheese', 'Soft sesame bun'], drift: 0,
    theme: { mid: '#ff9f4a', edge: '#ee4509', word: '#ffd3a0', shade: '#e25410', ink: '#380d00', soft: 'rgba(56,13,0,.88)', line: 'rgba(56,13,0,.24)', button: '#380d00', onButton: '#ffe9d2', liquid: '#f8650c', ribbon: '#ffc766' },
    art: { cup: food0, deep: deep0, thumb: thumb0, ring: ring_orange, bits: bits_food, relief: relief_food } },
  { id: 'sandwich', word: 'SANDWICH', name: 'Club Sandwich', slug: 'club-sandwich', price: 550, about: 'Triple-layer toast with chicken, egg, cheese and fresh salad.', taste: 'Crunchy outside, creamy and fresh inside.', inside: ['Grilled chicken', 'Toasted bread', 'Fresh salad'], drift: 0,
    theme: { mid: '#ffe07a', edge: '#ffa60a', word: '#fff3bf', shade: '#f0a000', ink: '#402000', soft: 'rgba(64,32,0,.86)', line: 'rgba(64,32,0,.22)', button: '#17552f', onButton: '#fff8dd', liquid: '#f7a206', ribbon: '#fff0a8' },
    art: { cup: food1, deep: deep1, thumb: thumb1, ring: ring_mango, bits: bits_food, relief: relief_food } },
  { id: 'pizza', word: 'PIZZA', name: 'Chicken Tikka Pizza', slug: 'chicken-tikka-pizza', price: 1200, about: 'Tikka chicken, olives and plenty of cheese on a hand-stretched base.', taste: 'Hot from the oven with a golden crust.', inside: ['Tikka chicken', 'Mozzarella', 'Olives'], drift: 0,
    theme: { mid: '#ff8a66', edge: '#c4221a', word: '#ffd9cc', shade: '#d23a26', ink: '#2d0400', soft: 'rgba(45,4,0,.88)', line: 'rgba(45,4,0,.24)', button: '#2d0400', onButton: '#ffe6de', liquid: '#c81e14', ribbon: '#ffb199' },
    art: { cup: food2, deep: deep2, thumb: thumb2, ring: ring_strawberry, bits: bits_food, relief: relief_food } },
  { id: 'roll', word: 'ROLL', name: 'Chicken Roll', slug: 'chicken-roll', price: 350, about: 'Smoky chicken, onions and chutney wrapped in a crisp paratha.', taste: 'Spicy, smoky and easy to eat on the go.', inside: ['Chicken boti', 'Green chutney', 'Paratha'], drift: 0,
    theme: { mid: '#b9e27a', edge: '#4a9a35', word: '#e9f8cf', shade: '#3f8a2c', ink: '#0e2a08', soft: 'rgba(14,42,8,.88)', line: 'rgba(14,42,8,.24)', button: '#0e2a08', onButton: '#effbe0', liquid: '#4f9a2e', ribbon: '#d6f0a8' },
    art: { cup: food3, deep: deep3, thumb: thumb3, ring: ring_mango, bits: bits_food, relief: relief_food } },
  { id: 'chowmein', word: 'CHOWMEIN', name: 'Chicken Chow Mein', slug: 'chicken-chow-mein', price: 700, about: 'Wok-tossed noodles with chicken and crunchy vegetables.', taste: 'Smoky, saucy and served steaming hot.', inside: ['Noodles','Chicken','Vegetables'], drift: 0,
    theme: { mid: '#a96ad0', edge: '#4d2275', word: '#ecd9fb', shade: '#43196b', ink: '#ffffff', soft: 'rgba(255,255,255,.92)', line: 'rgba(255,255,255,.3)', button: '#ffffff', onButton: '#2b0d45', liquid: '#5b2a86', ribbon: '#d9b3f5' },
    art: { cup: food5, deep: deep5, thumb: thumb5, ring: ring_mango, bits: bits_food, relief: relief_food } },
  { id: 'drink', word: 'DRINK', name: 'Cold Coffee', slug: 'cold-coffee', price: 450, about: 'Chilled coffee and milk blended smooth and poured over ice.', taste: 'Cold, creamy and sweet. The perfect finish.', inside: ['Coffee', 'Cold milk', 'Ice'], drift: 0,
    theme: { mid: '#a8582a', edge: '#2a1009', word: '#d98a4c', shade: '#6d3216', ink: '#fff2e2', soft: 'rgba(255,242,226,.8)', line: 'rgba(255,242,226,.26)', button: '#ffd9a6', onButton: '#35150a', liquid: '#6a3115', ribbon: '#f3dcbf' },
    art: { cup: food4, deep: deep4, thumb: thumb4, ring: ring_coffee, bits: bits_coffee, relief: relief_coffee } },
]

export const CAFE = {
  title: 'Come hungry.',
  body: 'Order online for home delivery, or visit us. Freshly cooked when you order.',
  place: { street: 'Your street address', near: 'Your area, Karachi', hours: 'Daily, 12 pm to 11 pm', aerial: placeAerial, front: placeFront },
}

export const money = (n: number) => `Rs ${n.toLocaleString('en-PK')}`
