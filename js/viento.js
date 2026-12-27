// «Глубина любви»: lo que scene.js suma al fondo en la escena con `"wind"`. El pelo y la falda van
// en una imagen aparte, con transparencia, que se mueve sobre el fondo quieto: detrás está pintado
// lo que tapan. Las medidas son píxeles de la ilustración, de 1672 × 941.
export const WIND = `
uniform sampler2D loose; // pelo y falda
const vec4 PATCH = vec4(1048., 72., 280., 560.); // su lugar en la ilustración: origen y tamaño

vec3 blown(vec3 o, vec2 v, vec3 tint) {
  vec2 p = v * vec2(1672., 941.), q = (p - PATCH.xy) / PATCH.zw;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return o;
  // La brisa sopla hacia la derecha, por ráfagas que crecen y se calman.
  float gust = .55 + .30 * sin(t * .53 + .9 * sin(t * .21)) + .15 * sin(t * 1.27 + 1.);
  vec2 d = vec2(0.);
  float shade = 0.;
  if (p.y > 312.) {
    // Falda: quieta en la cintura y más suelta hacia la cola; las ondas bajan por la tela.
    float h = clamp((p.y - 334.) / 280., 0., 1.), k = h * sqrt(h), tail = smoothstep(1105., 1290., p.x);
    float a = t * 1.9 - p.y * .021 - p.x * .024, b = t * 2.9 - p.y * .034 + p.x * .017;
    d.x = k * (.32 + .68 * tail) * (8. * gust + (3. + 3.5 * gust) * sin(a) + 1.8 * sin(b));
    d.y = k * tail * (-3.5 * gust + 2.6 * sin(a - .9) + 1.2 * sin(b + .6));
    shade = k * (.055 * cos(a) + .025 * cos(b)) * (.6 + .6 * gust);
  } else if (p.y > 204. && p.x > 1165.) {
    // Trenza: cuelga de la mano de Luis y se mece desde ahí; la punta llega un poco después.
    float h = clamp((p.y - 212.) / 88., 0., 1.);
    d.x = h * sqrt(h) * (4.5 * gust + 3.6 * sin(t * 1.55 - h * 1.7) + 1.3 * h * sin(t * 3.3 - h * 5.));
    d.y = -h * h * 1.2 * gust;
  } else if (p.x > 1136. && p.y > 129.) {
    // Pelo suelto de Natalia, atrás de la cabeza. Cerca de la mano y de la cara no se mueve.
    float k = smoothstep(1152., 1196., p.x) * smoothstep(183., 166., p.y);
    d = k * vec2(1.4 * gust + 1.5 * sin(t * 2.1 - p.y * .13), .8 * sin(t * 2.6 - p.x * .11));
  } else {
    // Pelo de Luis: solo las puntas, y menos.
    float k = smoothstep(22., 46., length((p - vec2(1102., 120.)) * vec2(1., 1.15)));
    d = k * vec2(1.0 * gust + 1.2 * sin(t * 2.3 - p.x * .07 + p.y * .10), .8 * sin(t * 2.9 - p.x * .10));
  }
  vec4 c = texture2D(loose, q - d / PATCH.zw); // viene multiplicado por su transparencia
  return o * (1. - c.a) + c.rgb * (1. + shade) * tint;
}
`;
