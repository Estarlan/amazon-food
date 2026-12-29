// Created: 15:41 09-Dec-2026
// Updated: 21:57 09-Dec-2026
// Updated: 12:36 29-Dec-2026
const DEFAULT_SETTINGS = {
  restaurant_name: 'Amazon Food',
  city: 'Florencia, Caquetá',
  address: 'Carrera 14 # 11 H - 57, Barrio La Bocana',
  phone: '3112882935',
  seconds_per_question: '12',
  questions_per_attempt: '4',
  strict_anticheat: '1',
  max_daily_winners: '10',
  contest_enabled: '1',
  admin_pin: '2026',
  jornada_override: '',
};

const QUESTIONS_SEED = [
  // 20 preguntas de Cultura General del Departamento del Caquetá
  {
    category: 'caqueta',
    prompt: '¿Con qué apelativo turístico e histórico se conoce a Florencia, capital del Caquetá?',
    options: [
      'La Puerta de Oro de la Amazonía Colombiana',
      'La Perla del Magdalena',
      'La Ciudad Blanca del Sur',
      'La Capital Musical de la Selva',
    ],
    correct_index: 0,
    difficulty: 'facil',
    fact: 'Florencia recibe el nombre de Puerta de Oro de la Amazonía Colombiana por conectar la cordillera Andina con la inmensa llanura amazónica.',
  },
  {
    category: 'caqueta',
    prompt: '¿Cuántos municipios integran oficialmente el departamento del Caquetá?',
    options: ['12 municipios', '16 municipios', '20 municipios', '14 municipios'],
    correct_index: 1,
    difficulty: 'media',
    fact: 'El Caquetá cuenta con 16 municipios, entre ellos Florencia, San Vicente del Caguán, Belén de los Andaquíes, El Doncello y Puerto Rico.',
  },
  {
    category: 'caqueta',
    prompt: '¿En qué fecha fue fundada la ciudad de Florencia por el fraile capuchino Doroteo de Pupiales?',
    options: [
      '20 de julio de 1910',
      '12 de octubre de 1898',
      '25 de diciembre de 1902',
      '7 de agosto de 1905',
    ],
    correct_index: 2,
    difficulty: 'media',
    fact: 'Florencia fue fundada el 25 de diciembre de 1902 por Fray Doroteo de Pupiales alrededor de la bodega cauchera de La Perdiz.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué Parque Nacional Natural compartido entre Caquetá y Guaviare es Patrimonio Mixto de la Humanidad por la UNESCO?',
    options: [
      'Parque Nacional Natural Tayrona',
      'Parque Nacional Natural Serranía de Chiribiquete',
      'Parque Nacional Natural El Cocuy',
      'Parque Nacional Natural Los Katíos',
    ],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'La Serranía de Chiribiquete alberga tepuyes milenarios y más de 75.000 pictogramas rupestres declarados Patrimonio Mixto por la UNESCO en 2018.',
  },
  {
    category: 'caqueta',
    prompt: '¿Cuál de estos productos lácteos del departamento obtuvo Denominación de Origen Protegida en Colombia?',
    options: [
      'El Queso Caqueteño',
      'La Cuajada del Orteguaza',
      'El Queso Azul Amazónico',
      'El Yogur de Arazá',
    ],
    correct_index: 0,
    difficulty: 'facil',
    fact: 'El Queso del Caquetá cuenta con Denominación de Origen gracias a su tradición ganadera y sabor característico en quesillo y queso doble crema.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué río atraviesa el casco urbano de Florencia y es símbolo cotidiano de sus habitantes?',
    options: ['Río Atrato', 'Río Hacha', 'Río Sinú', 'Río Guatapurí'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'El río Hacha nace en la cordillera Oriental, cruza Florencia y desemboca en el río Orteguaza, afluente del gran río Caquetá.',
  },
  {
    category: 'caqueta',
    prompt: '¿Cuál de estos frutos ácidos y aromáticos es emblema gastronómico de la Amazonía caqueteña?',
    options: ['Arazá', 'Feijoa', 'Uchuva andina', 'Breva'],
    correct_index: 0,
    difficulty: 'facil',
    fact: 'El arazá (Eugenia stipitata) es un fruto amazónico amarillo de aroma intenso usado en jugos, salsas agridulces y postres en el Caquetá.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué fruto amazónico pariente cercano del cacao se cultiva en el Caquetá para jugos, postres y salsas?',
    options: ['Lulo', 'Copoazú', 'Gulupa', 'Curuba'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'El copoazú (Theobroma grandiflorum) pertenece a la familia del cacao; su pulpa blanca cremosa se usa en néctares, helados y cocina de autor.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué pez gigante de agua dulce habita la cuenca amazónica y es protagonista de la gastronomía regional?',
    options: ['Pirarucú', 'Salmón atlántico', 'Róbalo de mar', 'Trucha arcoíris'],
    correct_index: 0,
    difficulty: 'facil',
    fact: 'El pirarucú (Arapaima gigas) es uno de los peces de escamas de agua dulce más grandes del mundo y su carne blanca es muy apreciada en la cocina amazónica.',
  },
  {
    category: 'caqueta',
    prompt: '¿Cuál es el nombre de la principal universidad pública con sede en Florencia, Caquetá?',
    options: [
      'Universidad del Surcolombiano',
      'Universidad de la Amazonia',
      'Universidad Tecnológica del Piedemonte',
      'Universidad del Caguán',
    ],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'La Universidad de la Amazonia (Uniamazonia), fundada como ITUSCO en 1971, tiene su sede principal en Florencia y lidera investigación amazónica.',
  },
  {
    category: 'caqueta',
    prompt: '¿Cuál es la plaza principal en el centro histórico de Florencia frente a la Catedral Nuestra Señora de Lourdes?',
    options: [
      'Plaza de Bolívar',
      'Parque Santander',
      'Parque Simón Bolívar',
      'Plaza de los Fundadores',
    ],
    correct_index: 1,
    difficulty: 'media',
    fact: 'El Parque Santander es el corazón cívico de Florencia, rodeado por la Catedral Nuestra Señora de Lourdes, el edificio de la Gobernación y el comercio local.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué fiesta tradicional reúne música, danza y comparsas del piedemonte cada año en Florencia?',
    options: [
      'Feria de las Flores',
      'Festival Folclórico del Piedemonte Amazónico',
      'Carnaval de Negros y Blancos',
      'Festival de la Leyenda Vallenata',
    ],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'El Festival Folclórico del Piedemonte Amazónico celebra las raíces sanjuaneras, indígenas y campesinas del departamento del Caquetá.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué importante puerto fluvial conecta históricamente a Florencia y al sur del Caquetá por el río Orteguaza?',
    options: ['Puerto Venecia', 'Puerto Boyacá', 'Puerto Carreño', 'Puerto Asís'],
    correct_index: 0,
    difficulty: 'dificil',
    fact: 'Puerto Venecia, sobre el río Orteguaza, es uno de los embarcadero fluviales clave de Florencia hacia municipios ribereños como Milán y Solano.',
  },
  {
    category: 'caqueta',
    prompt: '¿Cuál de estos pueblos indígenas tiene presencia ancestral reconocida en el territorio del Caquetá?',
    options: ['Wayúu', 'Coreguaje', 'Arhuaco', 'Emberá Chamí'],
    correct_index: 1,
    difficulty: 'media',
    fact: 'En el Caquetá habitan pueblos indígenas como los Coreguaje, Uitoto (Murui-Muina), Andaquí, Nasa e Inga, guardianes de la biodiversidad amazónica.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué municipio caqueteño es reconocido por su cacao fino, eco-turismo en la cordillera y el río Pescado?',
    options: ['Belén de los Andaquíes', 'Maicao', 'Ipiales', 'Momil'],
    correct_index: 0,
    difficulty: 'media',
    fact: 'Belén de los Andaquíes destaca por sus reservas hídricas cristalinas, la Escuela Audiovisual Infantil y el cultivo sostenible de cacao amazónico.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué Parque Nacional Natural protege el piedemonte andino-amazónico entre Caquetá y Cauca?',
    options: [
      'PNN Alto Fragua Indi-Wasi',
      'PNN Gorgona',
      'PNN Sierra Nevada de Santa Marta',
      'PNN Salamanca',
    ],
    correct_index: 0,
    difficulty: 'dificil',
    fact: 'El PNN Alto Fragua Indi-Wasi ("Casa del Sol" en lengua inga) fue creado en 2002 junto a comunidades indígenas Inga para proteger selvas de piedemonte.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué semilla amazónica rica en Omega 3, 6 y 9 se cultiva hoy como superalimento en fincas del Caquetá?',
    options: ['Sacha inchi', 'Quinua real', 'Amaranto andino', 'Chía mexicana'],
    correct_index: 0,
    difficulty: 'media',
    fact: 'El sacha inchi (conocido como maní amazónico) crece en enredaderas del Caquetá y se aprovecha en aceites prensados y snacks tostados.',
  },
  {
    category: 'caqueta',
    prompt: '¿Cuál es el municipio más extenso en superficie del departamento del Caquetá?',
    options: ['Solano', 'Morelia', 'Albania', 'Curillo'],
    correct_index: 0,
    difficulty: 'dificil',
    fact: 'Solano ocupa más de 40.000 km² en el oriente caqueteño y conecta gran parte de la selva amazónica y el río Caquetá.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué nombre recibe la técnica tradicional amazónica de ahumar lentamente pescado envuelto en hojas de bijao o plátano?',
    options: ['Moqueado', 'Escabeche frío', 'Curado en salmuera', 'Braseado rápido'],
    correct_index: 0,
    difficulty: 'media',
    fact: 'El pescado moqueado es una preparación ancestral amazónica sobre brasa suave y hojas verdes que conserva el aroma de la selva.',
  },
  {
    category: 'caqueta',
    prompt: '¿Qué municipio vecino a Florencia, sobre la vía hacia el sur, es famoso por sus balnearios sobre el río Bodoquero?',
    options: ['Morelia', 'Valparaíso', 'Cartagena del Chairá', 'San José del Fragua'],
    correct_index: 0,
    difficulty: 'media',
    fact: 'Morelia, a pocos minutos de Florencia, es un destino clásico de paseo familiar junto a las aguas del río Bodoquero.',
  },

  // 20 preguntas de Deporte y Fútbol Colombiano Nacional
  {
    category: 'futbol',
    prompt: '¿En qué año ganó la Selección Colombia su única Copa América hasta hoy, siendo anfitriona del torneo?',
    options: ['1999', '2001', '2004', '2011'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Colombia ganó la Copa América 2001 invicta, con 6 victorias en 6 partidos y sin recibir ningún gol en contra.',
  },
  {
    category: 'futbol',
    prompt: '¿Quién anotó el gol de cabeza con el que Colombia venció 1-0 a México en la final de la Copa América 2001?',
    options: [
      'Víctor Hugo Aristizábal',
      'Iván Ramiro Córdoba',
      'Juan Pablo Ángel',
      'Gerardo Bedoya',
    ],
    correct_index: 1,
    difficulty: 'media',
    fact: 'El capitán Iván Ramiro Córdoba marcó de cabeza al minuto 65 en el Estadio El Campín de Bogotá para darle el título a Colombia.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué jugador colombiano ganó la Bota de Oro como máximo goleador del Mundial de Brasil 2014 con 6 tantos?',
    options: [
      'Radamel Falcao García',
      'James Rodríguez',
      'Carlos Bacca',
      'Teófilo Gutiérrez',
    ],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'James Rodríguez anotó 6 goles en 5 partidos en Brasil 2014, incluido su recordado gol de volea ante Uruguay en el Maracaná.',
  },
  {
    category: 'futbol',
    prompt: '¿Cuántas Copas Libertadores de América ha ganado Atlético Nacional en su historia?',
    options: ['1 título', '2 títulos (1989 y 2016)', '3 títulos', 'Ninguna'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Atlético Nacional fue el primer club colombiano en ganar la Libertadores en 1989 ante Olimpia y repitió en 2016 frente a Independiente del Valle.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué club colombiano sorprendió al continente al ganar la Copa Libertadores de 2004 frente a Boca Juniors?',
    options: ['Deportivo Cali', 'Once Caldas', 'América de Cali', 'Junior de Barranquilla'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Dirigido por Luis Fernando Montoya, Once Caldas empató 1-1 en Manizales y ganó la tanda de penaltis contra Boca Juniors en 2004.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué equipo colombiano conquistó la Copa Sudamericana en 2015 al vencer por penaltis a Huracán en El Campín?',
    options: [
      'Independiente Santa Fe',
      'Millonarios',
      'Deportes Tolima',
      'Independiente Medellín',
    ],
    correct_index: 0,
    difficulty: 'media',
    fact: 'Independiente Santa Fe se convirtió en 2015 en el primer equipo colombiano campeón de la Copa Sudamericana.',
  },
  {
    category: 'futbol',
    prompt: '¿En qué fecha ocurrió el histórico triunfo 5-0 de la Selección Colombia sobre Argentina en Buenos Aires?',
    options: [
      '5 de septiembre de 1993',
      '19 de junio de 1990',
      '10 de octubre de 1997',
      '15 de noviembre de 2001',
    ],
    correct_index: 0,
    difficulty: 'media',
    fact: 'El 5 de septiembre de 1993 en el estadio Monumental, Colombia goleó 5-0 con dobletes de Asprilla y Rincón y un tanto del Tren Valencia.',
  },
  {
    category: 'futbol',
    prompt: '¿En qué estadio inglés ejecutó René Higuita la famosa jugada de "El Escorpión" en 1995?',
    options: ['Old Trafford', 'Wembley', 'Anfield', 'Stamford Bridge'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'El 6 de septiembre de 1995 en el antiguo estadio de Wembley, Higuita despejó un remate de Jamie Redknapp con los tacones en el aire.',
  },
  {
    category: 'futbol',
    prompt: '¿Cuál es el estadio donde habitualmente juega de local la Selección Colombia en Barranquilla?',
    options: [
      'Estadio Metropolitano Roberto Meléndez',
      'Estadio Romelio Martínez',
      'Estadio Pascual Guerrero',
      'Estadio Hernán Ramírez Villegas',
    ],
    correct_index: 0,
    difficulty: 'facil',
    fact: 'Inaugurado en 1986, el Estadio Metropolitano Roberto Meléndez de Barranquilla es la casa histórica de las eliminatorias de Colombia.',
  },
  {
    category: 'futbol',
    prompt: '¿Quién es considerado el máximo goleador histórico de la Selección Colombia masculina de mayores?',
    options: [
      'Faustino Asprilla',
      'Radamel Falcao García',
      'Arnoldo Iguarán',
      'Luis Díaz',
    ],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Radamel Falcao García lidera la tabla histórica de goleadores de la Selección Colombia superando el récord previo de Arnoldo Iguarán.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué emblemático #10 capitaneó a la Selección Colombia en los Mundiales de Italia 90, USA 94 y Francia 98?',
    options: [
      'Leonel Álvarez',
      'Carlos "El Pibe" Valderrama',
      'Freddy Rincón',
      'Víctor Pacheco',
    ],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Carlos Valderrama disputó 111 partidos con la tricolor, jugó tres Copas del Mundo consecutivas y tiene una estatua en Santa Marta.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué ciclista colombiano se convirtió en el primer latinoamericano en ganar el Tour de Francia en 2019?',
    options: ['Nairo Quintana', 'Egan Bernal', 'Rigoberto Urán', 'Santiago Botero'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Con apenas 22 años, Egan Bernal conquistó el Tour de Francia 2019 y posteriormente ganó el Giro de Italia en 2021.',
  },
  {
    category: 'futbol',
    prompt: '¿En qué disciplina deportiva conquistó Mariana Pajón dos medallas de oro olímpicas para Colombia (2012 y 2016)?',
    options: ['Atletismo', 'Ciclismo BMX', 'Patinaje de velocidad', 'Halterofilia'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Mariana Pajón ganó oro en Londres 2012, oro en Río 2016 y plata en Tokio 2020 en ciclismo BMX racing.',
  },
  {
    category: 'futbol',
    prompt: '¿Quién le dio a Colombia la primera medalla de oro olímpica de su historia en Sídney 2000?',
    options: [
      'Ximena Restrepo',
      'María Isabel Urrutia',
      'Caterine Ibargüen',
      'Jackeline Rentería',
    ],
    correct_index: 1,
    difficulty: 'media',
    fact: 'María Isabel Urrutia obtuvo el histórico primer oro olímpico de Colombia en levantamiento de pesas femenino (75 kg) en Sídney 2000.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué atleta colombiana ganó la medalla de oro olímpica en salto triple en Río de Janeiro 2016?',
    options: [
      'Caterine Ibargüen',
      'Flor Denis Ruiz',
      'Evelis Aguilar',
      'Sandra Lorena Arenas',
    ],
    correct_index: 0,
    difficulty: 'facil',
    fact: 'Caterine Ibargüen logró un salto de 15,17 metros en Río 2016, sumando el oro olímpico a su plata de Londres 2012.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué dos grandes vueltas europeas ganó Nairo Quintana entre 2014 y 2016?',
    options: [
      'Tour de Francia y Giro de Italia',
      'Giro de Italia (2014) y Vuelta a España (2016)',
      'Solo la Vuelta a España',
      'Tour de Francia y Vuelta a España',
    ],
    correct_index: 1,
    difficulty: 'media',
    fact: 'Nairo Quintana ganó el Giro de Italia en 2014 y la Vuelta a España en 2016, además de subir tres veces al podio del Tour de Francia.',
  },
  {
    category: 'futbol',
    prompt: '¿En qué estadio de Bogotá juegan como locales tanto Millonarios como Independiente Santa Fe?',
    options: [
      'Estadio Nemesio Camacho El Campín',
      'Estadio Metropolitano de Techo',
      'Estadio Alfonso López',
      'Estadio Palogrande',
    ],
    correct_index: 0,
    difficulty: 'facil',
    fact: 'Inaugurado en 1938, El Campín es la casa del clásico capitalino entre Millonarios y Santa Fe.',
  },
  {
    category: 'futbol',
    prompt: '¿Qué futbolista colombiana fue nominada al Premio Puskás y brilló en el Mundial Femenino 2023 con su gol a Alemania?',
    options: ['Catalina Usme', 'Linda Caicedo', 'Mayra Ramírez', 'Leicy Santos'],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'Linda Caicedo anotó un golazo ante Alemania en Sídney durante el Mundial Femenino 2023, elegido el mejor gol del torneo.',
  },
  {
    category: 'futbol',
    prompt: '¿Cómo se llama el torneo oficial de la primera división del fútbol profesional masculino en Colombia?',
    options: [
      'Copa Libertadores Local',
      'Liga BetPlay Dimayor',
      'Superliga de Clubes del Norte',
      'Torneo Nacional Amateur',
    ],
    correct_index: 1,
    difficulty: 'facil',
    fact: 'La Categoría Primera A organizada por la Dimayor se disputa actualmente bajo el nombre comercial de Liga BetPlay Dimayor.',
  },
  {
    category: 'futbol',
    prompt: '¿Contra qué selección europea empató Colombia 1-1 con gol agónico de Freddy Rincón en el Mundial de Italia 1990?',
    options: ['Italia', 'Alemania Federal', 'Inglaterra', 'España'],
    correct_index: 1,
    difficulty: 'media',
    fact: 'El 19 de junio de 1990 en Milán, Freddy Rincón definió entre las piernas de Bodo Illgner al minuto 90+3 frente a la futura campeona Alemania.',
  },
];

const MENU_SEED = [
  {
    category: 'Almuerzos del Día',
    name: 'Almuerzo Ejecutivo Amazon Food',
    description:
      'Churrasco o pechuga a la brasa, consomé en cazuela de barro, arroz blanco, tajadas de plátano maduro, aguacate fresco y jugo natural del día.',
    price_cop: 22000,
    prep_minutes: 12,
    badge: 'Más pedido',
    image_url: '/images/dish-almuerzo-caqueteno.png',
    sort_order: 1,
  },
  {
    category: 'Almuerzos del Día',
    name: 'Casuela Caqueteña Especial',
    description:
      'Corte de res madurado en salsa criolla de hogao con queso caqueteño derretido, arroz con coco, yuca frita y limonada de arazá.',
    price_cop: 26000,
    prep_minutes: 15,
    badge: 'Apto premio',
    image_url: '/images/dish-almuerzo-caqueteno.png',
    sort_order: 2,
  },
  {
    category: 'Platos Amazónicos',
    name: 'Pirarucú en Glaseado de Arazá',
    description:
      'Filete de pirarucú amazónico sellado a la plancha, reducción agridulce de arazá, arroz con coco y patacones crocantes en hoja de plátano.',
    price_cop: 42000,
    prep_minutes: 18,
    badge: 'De la casa',
    image_url: '/images/dish-pirarucu.png',
    sort_order: 3,
  },
  {
    category: 'Platos Amazónicos',
    name: 'Moqueado del Río Orteguaza',
    description:
      'Pescado amazónico ahumado lentamente en hojas de bijao con hierbas frescas, servido con fariña crocante, yuca cocida y ají de cocona.',
    price_cop: 39000,
    prep_minutes: 20,
    badge: 'Receta ancestral',
    image_url: '/images/dish-pirarucu.png',
    sort_order: 4,
  },
  {
    category: 'Parrilla & Burgers',
    name: 'Costillas BBQ de Copoazú & Panela',
    description:
      'Costillas de cerdo braseadas por 4 horas y laqueadas en salsa artesanal de copoazú y panela caqueteña, acompañadas de yucas crocantes.',
    price_cop: 44000,
    prep_minutes: 18,
    badge: 'Favorita',
    image_url: '/images/dish-costillas-copoazu.png',
    sort_order: 5,
  },
  {
    category: 'Parrilla & Burgers',
    name: 'Burger Selva Caqueteña',
    description:
      '180 g de carne angus a la parrilla, doble queso caqueteño fundido, láminas de plátano maduro caramelizado, tocineta crocante y pan brioche.',
    price_cop: 29000,
    prep_minutes: 14,
    badge: 'Recomendada',
    image_url: '/images/dish-hamburguesa-selva.png',
    sort_order: 6,
  },
  {
    category: 'Parrilla & Burgers',
    name: 'Doble Achiote Smash',
    description:
      'Doble carne sellada en costra crujiente, queso doble crema del Caquetá, cebolla caramelizada en cerveza negra y salsa ahumada de la casa.',
    price_cop: 32000,
    prep_minutes: 14,
    badge: null,
    image_url: '/images/dish-hamburguesa-selva.png',
    sort_order: 7,
  },
  {
    category: 'Entradas',
    name: 'Patacones Chiribiquete',
    description:
      'Cuatro patacones verdes crocantes coronados con carne desmechada en hogao tradicional, queso caqueteño rallado y guacamole fresco.',
    price_cop: 19000,
    prep_minutes: 10,
    badge: 'Para compartir',
    image_url: '/images/dish-entradas-patacon.png',
    sort_order: 8,
  },
  {
    category: 'Entradas',
    name: 'Yucas Crocantes con Suero & Queso',
    description:
      'Bastones de yuca amazónica dorados al punto, bañados en suero costeño suave, queso caqueteño y toque de cilantro fresco.',
    price_cop: 14000,
    prep_minutes: 8,
    badge: null,
    image_url: '/images/dish-costillas-copoazu.png',
    sort_order: 9,
  },
  {
    category: 'Bebidas de la Selva',
    name: 'Limonada Dorada de Arazá',
    description:
      'Fruta amazónica de arazá fresca, hielo frappé, toque de hierbabuena y borde de sal cítrica.',
    price_cop: 11000,
    prep_minutes: 5,
    badge: 'Refrescante',
    image_url: '/images/dish-bebidas-selva.png',
    sort_order: 10,
  },
  {
    category: 'Bebidas de la Selva',
    name: 'Smoothie Morado de Asaí',
    description:
      'Pulpa pura de asaí amazónico batida con banano bocadillo y miel de abejas del piedemonte.',
    price_cop: 13500,
    prep_minutes: 5,
    badge: 'Energía natural',
    image_url: '/images/dish-bebidas-selva.png',
    sort_order: 11,
  },
  {
    category: 'Bebidas de la Selva',
    name: 'Malteada Cremosa de Copoazú',
    description:
      'Pulpa de copoazú combinada con helado artesanal de vainilla y ralladura de cacao caqueteño.',
    price_cop: 14500,
    prep_minutes: 6,
    badge: 'Dulce de autor',
    image_url: '/images/dish-bebidas-selva.png',
    sort_order: 12,
  },
];

export function seedDatabase(db) {
  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(key, value);
  }

  const questionCount = db.prepare('SELECT COUNT(*) as total FROM questions').get().total;
  if (questionCount === 0) {
    const now = new Date().toISOString();
    const insertQ = db.prepare(`
      INSERT INTO questions (category, prompt, options_json, correct_index, difficulty, fact, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const q of QUESTIONS_SEED) {
      insertQ.run(
        q.category,
        q.prompt,
        JSON.stringify(q.options),
        q.correct_index,
        q.difficulty,
        q.fact,
        now
      );
    }
  }

  const menuCount = db.prepare('SELECT COUNT(*) as total FROM menu_items').get().total;
  if (menuCount === 0) {
    const insertMenu = db.prepare(`
      INSERT INTO menu_items (category, name, description, price_cop, prep_minutes, badge, image_url, available, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    for (const item of MENU_SEED) {
      insertMenu.run(
        item.category,
        item.name,
        item.description,
        item.price_cop,
        item.prep_minutes,
        item.badge,
        item.image_url,
        item.sort_order
      );
    }
  }
}
