/*
  CAFÉ JAGUAR MENU, edit this file to change the menu.
  Both pages (Español and English) read from here, so a price changed once changes everywhere.

  Each item:
    p      price in colones (1300 = ₡1,300)
    es/en  name in each language (write it once if it's the same in both)
    des/den  short description in Spanish / English (optional)
    tags   "v" vegetarian, "vg" vegan, "gf" gluten free (optional)
    add    extras: [Spanish, English, price]
    hide   true to take an item off the menu without deleting it
*/
window.MENU = {
  footer: {
    es: ["Sinpe / Solo efectivo", "PayPal + 13%", "10% servicio no incluido"],
    en: ["Sinpe / Cash only", "PayPal + 13%", "10% service not included"]
  },
  sections: [
    {
      es: "Café", en: "Coffee",
      items: [
        { es: "Espresso", p: 1300 },
        { es: "Macchiato", p: 1600 },
        { es: "Cortado", p: 1600 },
        { es: "Americano", p: 1800 },
        { es: "Flat White", p: 2800 },
        { es: "Latte", p: 2800 },
        { es: "Cappuccino", p: 2700 },
        { es: "Affogato", p: 3000 },
        { es: "Mochaccino", en: "Mocaccino", p: 3500,
          des: "Latte con una mezcla de cacao, vainilla, jengibre y cúrcuma de origen local",
          den: "Latte with a locally sourced cacao, vanilla, ginger and turmeric mix" },
        { es: "Filtrado", en: "Pour Over", p: 3000,
          des: "Extracción en vándola, artefacto 100% costarricense, ideal para obtener un sabor suave y limpio, resaltando la dulzura natural y los aromas florales y/o frutales de nuestros granos",
          den: "Brewed with a vándola, a 100% Costa Rican device, for a smooth, clean cup that brings out the natural sweetness and floral or fruity aromas of our beans" },
        { es: "Latte de Vainilla", en: "Vanilla Latte", p: 2900,
          des: "Latte clásico con vainilla casera cultivada localmente y azúcar cruda",
          den: "Classic latte with our homemade, locally grown vanilla and raw sugar" },
        { es: "Poción de Amor", en: "Love Potion", p: 3000,
          des: "Latte clásico con nuestro dulce de leche casero",
          den: "Classic latte with our homemade dulce de leche" },
        { es: "Espresso Tonic", p: 3700,
          des: "Doble shot de espresso, agua tónica y un toque de jugo cítrico",
          den: "Double shot of espresso, tonic water and a touch of citrus juice" },
        { es: "Symbiosis", p: 3000,
          des: "Café espresso vertido sobre agua de pipa fresca",
          den: "Espresso poured over fresh coconut water" },
        { es: "Lluvia Ámbar", en: "Amber Rain", p: 2600,
          des: "Tu clásico americano helado con un toque de sirope de mango",
          den: "Your classic iced americano with a mango twist" },
        { es: "Energía Tropical", en: "Tropical Energy", p: 2800,
          des: "Café americano, cacao de origen local, jengibre, cúrcuma y espuma fría de vainilla y avena",
          den: "Americano, locally sourced cacao, ginger, turmeric and vanilla oat cold foam" }
      ],
      extras: [
        ["Agrega un shot extra de espresso", "Add an extra shot of espresso", 800],
        ["Convierte tu bebida favorita en fría", "Make your favorite drink iced", 400],
        ["Agrega colágeno", "Add collagen", 800],
        ["Convierte tu café en descafeinado con un blend adaptógeno de hongos", "Make your coffee decaf with an organic mushroom blend", 1000],
        ["Cambia tu leche a sin lactosa, de avena o de almendras", "Switch to lactose-free, oat or almond milk", 600]
      ]
    },
    {
      es: "Infusiones", en: "Infusions",
      items: [
        { es: "Matcha Latte", p: 2700, des: "Matcha ceremonial + leche", den: "Ceremonial matcha + silky milk" },
        { es: "Matcha del Caribe", en: "Caribbean Matcha", p: 3000,
          des: "Matcha ceremonial + agua de coco, hielo y miel", den: "Iced ceremonial matcha + coconut water" },
        { es: "Dulce Beso", en: "Sweet Kiss", p: 3000,
          des: "Latte de matcha ceremonial con dulce de leche", den: "Ceremonial matcha latte with dulce de leche" },
        { es: "Matcha y Vainilla", en: "Vanilla Jungle", p: 3000,
          des: "Matcha ceremonial, leche y jarabe de vainilla", den: "Ceremonial matcha and vanilla syrup" },
        { es: "Golden Milk", p: 2800,
          des: "Latte de cúrcuma, jengibre y miel con especias y leche cremosa",
          den: "Turmeric, ginger and honey latte with a slow, creamy finish" },
        { es: "Golden Matcha", p: 3000,
          des: "Matcha ceremonial con golden milk", den: "Ceremonial matcha with golden milk" },
        { es: "Chai Latte", en: "House Chai Latte", p: 2800,
          des: "Chai casero con pétalos de rosa y leche cremosa", den: "Homemade chai with rose petals and milk" },
        { es: "Dirty Chai Latte", p: 3400,
          des: "Chai casero con un shot de espresso, pétalos de rosa y leche cremosa",
          den: "House chai with a shot of espresso and milk" },
        { es: "Cacao Congo", en: "Cacao Howler", p: 3000,
          des: "Cacao local, vainilla, jengibre, cúrcuma, especias y un toque de sal marina",
          den: "Hot cacao, vanilla and a touch of sea salt" },
        { es: "Té de la Casa", en: "Jungle Tea", p: 1300,
          des: "Pregunta por nuestra selección de tés de hojas sueltas de origen local",
          den: "Ask for our locally sourced loose-leaf tea selection" }
      ]
    },
    {
      es: "Licuados", en: "Smoothies",
      items: [
        { es: "Guerrero Solar", p: 4000,
          des: "Mango, piña, agua de coco, cayena, jengibre, pitahaya en polvo, cúrcuma y polen de abeja",
          den: "Mango, pineapple, coconut water, cayenne, ginger, dragon fruit powder, turmeric and bee pollen" },
        { es: "Jungle Shaman", p: 4000,
          des: "Banano, mantequilla de maní, nibs de cacao, leche de almendra, agua de pipa, carne de coco, aceite de coco, canela y chía",
          den: "Banana, peanut butter, cacao nibs, almond milk, coconut water, coconut flesh, coconut oil, cinnamon and chia" },
        { es: "Amor de Caribe", p: 4000,
          des: "Té de rosa de jamaica, banano, arándano, jengibre, semillas de chía, vainilla, limón y espirulina azul",
          den: "Hibiscus tea, banana, blueberry, ginger, chia seeds, vanilla, lemon and blue spirulina" },
        { es: "Paraíso", en: "Paradise", p: 3000,
          des: "Una fruta de temporada en agua de pipa", den: "One seasonal fruit in coconut water" },
        { es: "Magianatura", p: 4200,
          des: "Maracuyá, mango, limón, espirulina, polen de abeja, agua de pipa y menta",
          den: "Passion fruit, mango, lemon, spirulina, bee pollen, coconut water and mint" },
        { es: "Ensueño del Mar", p: 4000,
          des: "Piña, banano, agua de pipa, leche de avena, yogurt, aguacate, espirulina azul, miel y pétalos de rosa",
          den: "Pineapple, banana, coconut water, oat milk, yogurt, avocado, blue spirulina, honey and rose petals" },
        { es: "Mango Bloom", p: 3800,
          des: "Mango, pétalos de rosa y yogurt", den: "Mango, a hint of rose petals and yogurt" },
        { es: "Tropical", en: "Tropics", p: 2000,
          des: "Una fruta de temporada en agua", den: "One seasonal fruit in water" }
      ],
      extras: [
        ["Añade un superalimento extra: polen de abeja, espirulina, colágeno o chía", "Add an extra superfood: bee pollen, spirulina, collagen or chia", 700],
        ["Cambia la leche de la receta sin costo adicional", "Change the milk in any smoothie, free of charge", 0]
      ]
    },
    {
      es: "Dulce Placer", en: "Sweet Pleasures",
      items: [
        { es: "Frappuccino de Galleta", en: "Chocolate Frappuccino", p: 4600,
          des: "Doble espresso, jarabe de chocolate, galleta de triple chocolate, helado de vainilla, leche a elección, crema batida y hielo",
          den: "Two shots of espresso, homemade chocolate syrup, vanilla ice cream, milk, whipped cream and ice" },
        { es: "Frappuccino Pasión de Café", en: "Coffee Passion Frappuccino", p: 4600,
          des: "Dos shots de espresso, jarabe de caramelo, helado, tu elección de leche, crema batida y hielo",
          den: "Two shots of espresso, caramel syrup, ice cream, milk, whipped cream and ice" },
        { es: "Frappuccino Matcha Mango", en: "Matcha Mango Frappuccino", p: 4700,
          des: "Matcha ceremonial, jarabe de mango casero, helado de vainilla, leche a elección, crema batida y hielo",
          den: "Ceremonial matcha, homemade mango jam, vanilla ice cream, milk, whipped cream and ice" },
        { es: "Frappuccino Matcha Pasión", en: "Matcha Passion Frappuccino", p: 4700,
          des: "Matcha ceremonial, dulce de leche, helado de vainilla, leche a tu elección, crema batida y hielo",
          den: "Ceremonial matcha, dulce de leche, vanilla ice cream, milk, whipped cream and ice" },
        { es: "Affogato Milk Shake", p: 4700,
          des: "Dos bolas de helado de vainilla, leche y dos shots de espresso",
          den: "Two scoops of vanilla ice cream, milk and two shots of espresso" }
      ]
    },
    {
      es: "Mocktails", en: "Mocktails",
      items: [
        { es: "Melena de Oro", en: "Golden Mane", p: 4800,
          des: "Extracto orgánico de melena de león y de reishi, jengibre, zacate de limón, juanilama, maracuyá, limón, sal cítrica y azúcar cruda",
          den: "Organic lion's mane and reishi mushroom extract, ginger, lemongrass, lemon verbena, passion fruit, lemon, citric salt and raw sugar" },
        { es: "Skinni Dipp", p: 4800,
          des: "Extracto de reishi orgánico, jengibre, regaliz, canela, cardamomo, pimienta negra, nuez moscada, clavo de olor, espirulina azul, pétalos de rosa, miel y flor de jamaica",
          den: "Organic reishi mushroom extract, ginger, licorice, cinnamon, cardamom, black pepper, nutmeg, cloves, blue spirulina, rose petals, honey and hibiscus" }
      ]
    },
    {
      es: "Refrescos", en: "Refreshments",
      items: [
        { es: "Agua de Pipa", en: "Coconut Water", p: 1200 },
        { es: "Limonada", en: "Lemonade", p: 1800 },
        { es: "Limonada de Menta", en: "Mint Lemonade", p: 2200 },
        { es: "Limonada con Hibiscus", en: "Hibiscus Lemonade", p: 2300 },
        { es: "Rosa de Jamaica", en: "Iced Hibiscus Tea", p: 1800 }
      ]
    },
    {
      es: "Cositas Dulces", en: "Sweet Things",
      items: [
        { es: "Medialunas", p: 1800,
          add: [["Dulce de leche", "Dulce de leche", 700], ["Mermelada casera", "Homemade jam", 500], ["Nutella", "Nutella", 700]] },
        { es: "Galleta Triple Chocolate", en: "Triple Chocolate Cookie", p: 1800,
          des: "Para los amantes de lo dulce: chispas de chocolate, cacao y nibs de cacao",
          den: "For the sweet lovers: chocolate chips, cacao and cacao nibs",
          add: [["Helado", "Ice cream", 1000]] },
        { es: "Cheesecake de Pasión", en: "Passion Fruit Cheesecake", p: 3700, tags: ["gf"],
          des: "Pasión tropical casera con base de avena", den: "Homemade tropical bliss with an oat crust" },
        { es: "Snickers Vegano", en: "Vegan Snickers", p: 4500, tags: ["vg", "gf"],
          des: "Base de almendra y dátiles, cubierta con mantequilla de maní y chocolate negro",
          den: "Almond and date base, topped with peanut butter and dark chocolate" },
        { es: "Brownie de 100 Horas", en: "100 Hour Brownie", p: 4400,
          des: "Las cosas buenas toman tiempo. Mantequilla dorada, nibs de cacao locales, chocolate al 70% y 90%, cacao en polvo local, paciencia y amor",
          den: "Good things take time. Browned butter, local cacao nibs, 70% and 90% chocolate, local cacao powder, patience and love",
          add: [["Dulce de leche", "Dulce de leche", 700], ["Helado", "Ice cream", 1000]] },
        { es: "Banana Flambé", p: 5400, tags: ["gf"],
          des: "Banano caramelizado con ron, mantequilla y azúcar. Servido caliente con helado de vainilla y nibs de cacao",
          den: "Banana caramelized with rum, butter and raw sugar. Served hot with vanilla ice cream and cacao nibs" },
        { es: "Bliss Ball", p: 1800, tags: ["vg", "gf"],
          des: "Mantequilla de maní, dátiles, coco, avena y marañón",
          den: "Peanut butter, dates, coconut, oats and cashews" }
      ]
    },
    {
      es: "Tostadas", en: "Toasts",
      note: { es: "Todas las tostadas se pueden hacer sin gluten.", en: "All toasts can be made gluten free." },
      items: [
        { es: "Pechocha", p: 6000, tags: ["v"],
          des: "Aguacate cubierto con dos huevos, aceite de oliva, pétalos de flores y sésamo, acompañado de una ensalada",
          den: "Avocado spread topped with two eggs, olive oil, flower petals and sesame, with a side salad" },
        { es: "Soulmate", p: 7800,
          des: "Salmón, queso crema, cebollas encurtidas, eneldo, aguacate, pétalos de flores y vinagre balsámico, acompañado de ensalada",
          den: "Salmon, cream cheese, pickled onions, fresh dill, avocado, flower petals and balsamic vinegar, with a side salad" },
        { es: "Tomate", p: 4000, tags: ["v"],
          des: "Tomate rallado, queso mozzarella derretido, cubierto con tomate, pétalos de flores y aceite de oliva, acompañado de una ensalada",
          den: "Grated tomato spread, melted mozzarella, topped with tomato, flower petals and olive oil, with a side salad" },
        { es: "Avo", p: 5000, tags: ["vg"],
          des: "Aguacate, tomate asado, pétalos de flores y aceite de oliva con ensalada a un lado",
          den: "Avocado, roasted tomato, flower petals and olive oil, with a side salad" },
        { es: "La Vegana", en: "Vegan", p: 5900, tags: ["vg"],
          des: "Aguacate, berenjena en escabeche, tomate asado, pétalos de flores y untado de zanahoria con ensalada al lado",
          den: "Avocado, pickled eggplant, roasted tomato, flower petals and carrot spread, with a side salad" },
        { es: "Tuna Tataki", p: 7700,
          des: "Aguacate, atún grillado, semillas de sésamo, pistacho y pétalos de flores, acompañado de ensalada",
          den: "Avocado, grilled tuna, sesame seeds, pistachio and flower petals, with a side salad" },
        { es: "Tostada Matutina", en: "Morning Toast", p: 3200,
          des: "Dos tostadas con mantequilla, dulce de leche y mermelada casera al lado",
          den: "Two toasts with butter, dulce de leche and homemade jam on the side" }
      ]
    },
    {
      es: "Sándwiches", en: "Sandwiches",
      note: { es: "Todos los sándwiches se pueden hacer sin gluten.", en: "All sandwiches can be made gluten free." },
      items: [
        { es: "Jamón y Queso", en: "Ham and Cheese", p: 6000,
          des: "Pan de masa madre, jamón y queso fundido, mayonesa y tomate, acompañado de ensalada",
          den: "Sourdough, melted ham and cheese, mayo and tomato, with a side salad" },
        { es: "Veggie Party", p: 8000, tags: ["v"],
          des: "Pan focaccia con aguacate, repollo, tomate asado, zanahoria, berenjena encurtida, mayonesa vegana y pistacho, acompañado de una ensalada",
          den: "Focaccia with avocado, cabbage, roasted tomato, carrot, pickled eggplant, vegan mayo and pistachio, with a side salad" },
        { es: "Mi Amor", p: 3200,
          des: "Medialuna, jamón, mayonesa y queso mozzarella derretido",
          den: "Argentinian medialuna, ham, mayo and melted mozzarella" },
        { es: "Roast Beef", p: 8700,
          des: "Pan de focaccia con coleslaw, rosbif, queso mozzarella, tomate, huevo, cebollas y ensalada de acompañamiento",
          den: "Focaccia with coleslaw, roast beef, mozzarella, tomato, egg, onions and a side salad" },
        { es: "Amanecer", en: "Sunrise", p: 8600, tags: ["v"],
          des: "Pan de masa madre con huevo, crema de zanahoria, queso crema, queso mozzarella, tomate asado, cebollas encurtidas, berenjena encurtida, tomate, zanahoria, aguacate y ensalada a un lado",
          den: "Sourdough with egg, carrot spread, cream cheese, mozzarella, roasted tomato, pickled onions, pickled eggplant, tomato, carrot, avocado and a side salad" }
      ]
    },
    {
      es: "Más Cositas", en: "More Goods",
      items: [
        { es: "Tuna Tartare", p: 9000, tags: ["gf"],
          des: "Cuadrados de aguacate y mango cubiertos con atún marinado en salsa de soja y aceite de sésamo, pétalos de flores y semillas de sésamo",
          den: "Squares of avocado and mango topped with tuna marinated in soy sauce and sesame oil, flower petals and sesame seeds" },
        { es: "Ensalada Raíz", en: "Rooted Salad", p: 7900, tags: ["vg", "gf"],
          des: "Quinoa, calabaza asada, berenjena encurtida, aguacate, zanahoria, remolacha, mango, salsa de zanahoria con jengibre y cúrcuma, repollo, pétalos de flores y pistacho",
          den: "Quinoa, roasted pumpkin, pickled eggplant, avocado, carrot, beetroot, mango, carrot sauce with ginger and turmeric, cabbage, flower petals and pistachio",
          add: [["Atún extra", "Extra tuna", 3000]] },
        { es: "Salmón al Horno", en: "Healthy Baked Salmon", p: 10600, tags: ["gf"],
          des: "Salmón horneado con mantequilla, cubierto con semillas de sésamo y pétalos de flores. Acompañado de papas al horno y salsa casera",
          den: "Salmon baked with butter, topped with sesame seeds and flower petals, with baked potatoes and homemade sauce" },
        { es: "Tacos de Camarón", en: "Shrimp Tacos", p: 6700, hide: true,
          des: "Tres tacos con camarón al ajo en aceite de oliva, aguacate, tomate, coleslaw, queso mozzarella, limón y natilla",
          den: "Three tacos with garlic shrimp in olive oil, avocado, tomato, coleslaw, mozzarella, lime and sour cream" }
      ]
    }
  ]
};
