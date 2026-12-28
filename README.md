# Buscaminas

Buscaminas clásico (principiante, intermedio y experto) con cuentas de jugador y tabla de puntuaciones. Es una web estática: no hay que instalar ni compilar nada.

Para probarlo en tu equipo, abre `index.html`.

## Cuentas y tabla de puntuaciones

Cada jugador crea una cuenta con nombre y contraseña, sin correo. Se guarda su mejor tiempo en cada nivel. Funciona con Firebase:

1. Crea un proyecto en [Firebase](https://console.firebase.google.com) y, dentro, una **Realtime Database** en modo bloqueado.
2. En la pestaña **Reglas** de la base de datos, pega el contenido de `database.rules.json` y publícalo.
3. En **Authentication**, activa el proveedor **Correo electrónico/contraseña**.
4. Registra una app web y copia su `apiKey` y su `databaseURL` en `config.js`.

Las contraseñas las guarda Firebase, no este código. Como no se pide correo, no se pueden recuperar: si alguien olvida la suya, borra su usuario en Authentication y que cree la cuenta otra vez con el mismo nombre. Sus tiempos se conservan.

Las reglas solo dejan que cada cuenta mejore sus propios tiempos. El reloj funciona en el navegador, así que alguien con conocimientos podría enviar un tiempo falso con su propia cuenta.

## Versiones

En cada actualización, añade una entrada al principio de `js/versiones.js` y cambia los `?v=` de `index.html` por el número nuevo. Los jugadores que vuelvan verán una vez la lista de novedades.

## Pruebas

`node --test`
