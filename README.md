# WWOAH

**Una red social de belleza en la que no solo ves un look: lo haces tú.** Eliges un vídeo, sigues el tutorial paso a paso y publicas tu resultado.

App para iPhone y Android, web y base de datos. En pruebas internas, todavía sin publicar.

<p align="center">
  <img src="capturas/feed.jpg" width="200" alt="Feed de vídeos">
  <img src="capturas/tutorial.jpg" width="200" alt="Tutorial con sus pasos">
  <img src="capturas/recreate.jpg" width="200" alt="Modo Recreate, paso a paso">
  <img src="capturas/resultado.jpg" width="200" alt="Resultado publicado">
</p>

**La web**

<p align="center">
  <img src="capturas/web-portada.jpg" width="410" alt="Portada de la web">
  <img src="capturas/web-video.jpg" width="410" alt="Vídeo de presentación en la web">
</p>

## Mi papel

Me encargué de todo el proyecto: la app móvil, la web y la base de datos.

## Qué puede hacer una persona

- **Descubrir:** un feed vertical de vídeos, con "Para ti" y "Siguiendo".
- **Aprender:** cada vídeo lleva un tutorial con tiempo, dificultad, pasos y productos.
- **Recrear:** una guía a pantalla completa que recuerda en qué paso te quedaste.
- **Enseñar el resultado:** tu vídeo queda enlazado al tutorial original.
- **Participar:** comentarios, guardados, perfiles, seguir a otras personas, denuncias y bloqueos.
- **Entrar sin cuenta:** el modo invitado deja ver el contenido y solo pide registrarse cuando hace falta.

## Qué tiene la web

- **Presenta la app** con un vídeo, pantallas reales y una lista de espera.
- **Abre los looks compartidos:** quien recibe un enlace puede ver el vídeo sin instalar nada.
- **Se adapta** al móvil y al ordenador.

## Retos y cómo los resolví

**Que nadie pueda saltarse los permisos.** La app se puede manipular, así que las reglas están en la base de datos. Por ejemplo, solo puedes cambiar tu propio progreso, y las fechas las pone el servidor. [Las reglas](database/recreate_attempts.sql) tienen [26 comprobaciones automáticas](database/recreate_attempts.test.sql).

**No perder lo que la persona iba a hacer.** Si un invitado pulsa "Recreate", la app le pide entrar y después lo devuelve al mismo punto. Está en [`pending-social-action.ts`](app/src/lib/pending-social-action.ts) y [`auth-gate.tsx`](app/src/components/auth-gate.tsx).

**Funcionar con mala conexión.** El progreso se guarda primero en el teléfono y se envía cuando vuelve la conexión. Está en [`recreate-pending.ts`](app/src/lib/recreate-pending.ts).

## Tecnologías

| Parte | Herramientas |
| --- | --- |
| App | React Native, Expo, Expo Router, TypeScript, i18next |
| Web | React, TanStack Start, TypeScript |
| Servidor | Supabase: PostgreSQL, permisos por fila (RLS), cuentas y archivos |

## Por dónde empezar a leer

- [`app/src/app`](app/src/app): las pantallas.
- [`app/src/components/feed`](app/src/components/feed): el feed de vídeo.
- [`app/src/lib`](app/src/lib): la lógica y las llamadas al servidor.
- [`web/src`](web/src): la web.
- [`database`](database): un ejemplo de reglas de la base de datos, con sus pruebas.

## Sobre este repositorio

Es una muestra de mi trabajo para mi portafolio. El código pertenece a la empresa y se publica con su permiso, solo para consulta: no se puede copiar ni reutilizar. He quitado las claves, los datos reales y los recursos de marca, así que el proyecto se puede leer, pero no ejecutar tal cual. De la base de datos solo se incluye un ejemplo.

**Contacto:** Sergio Carlos, en [LinkedIn](https://www.linkedin.com/in/sergio-carlos-dev)
