# Buscaminas

Buscaminas clásico (principiante, intermedio y experto) con tabla de mejores tiempos por nombre. Es una web estática: no hay que instalar ni compilar nada.

Para probarlo en tu equipo, abre `index.html`.

## Compartir los récords

Sin configurar, los tiempos se guardan solo en cada navegador. Para que todos los jugadores vean la misma tabla:

1. Crea un proyecto en [Firebase](https://console.firebase.google.com) y, dentro, una **Realtime Database**.
2. En la pestaña **Reglas**, pega el contenido de `database.rules.json` y publícalo.
3. Copia la dirección de la base de datos en `databaseUrl`, dentro de `config.js`.

Las reglas permiten leer la tabla y mejorar un tiempo, pero no borrarlo ni empeorarlo. No hay contraseñas: cualquiera puede usar cualquier nombre, y alguien con conocimientos podría enviar un tiempo falso.

## Pruebas

`node --test`
