# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: hilos\PIH-05.spec.js >> PIH-05 - Recepcion y rechazo de solicitud deportiva
- Location: tests\integration\hilos\PIH-05.spec.js:47:1

# Error details

```
Error: expect(locator).toHaveCount(expected) failed

Locator:  getByRole('button', { name: /Ir a mi club/ })
Expected: 0
Received: 1
Timeout:  5000ms

Call log:
  - Expect "toHaveCount" getByRole('button', { name: /Ir a mi club/ }) with timeout 5000ms
  - waiting for getByRole('button', { name: /Ir a mi club/ })
    14 × locator resolved to 1 element
       - unexpected value "1"

```

# Page snapshot

```yaml
- generic [ref=f3e4]:
  - button "Volver" [ref=f3e6]
  - generic [ref=f3e11]:
    - generic [ref=f3e12]:
      - generic [ref=f3e14]:
        - generic [ref=f3e15]: PM
        - generic [ref=f3e17]:
          - heading "Pedro Martinez" [level=1] [ref=f3e18]
          - paragraph [ref=f3e19]: pih05-mwy31vi1@example.com
        - button "Editar perfil" [ref=f3e20]
      - generic [ref=f3e21]:
        - generic [ref=f3e22]:
          - heading "Información personal" [level=2] [ref=f3e23]
          - paragraph [ref=f3e24]: Revisa tus datos y mantén tu perfil actualizado.
        - generic [ref=f3e25]:
          - generic [ref=f3e26]:
            - generic [ref=f3e27]: 📞
            - generic [ref=f3e29]:
              - paragraph [ref=f3e30]: Teléfono
              - paragraph [ref=f3e31]: No registrado
          - generic [ref=f3e32]:
            - generic [ref=f3e33]: 📅
            - generic [ref=f3e35]:
              - paragraph [ref=f3e36]: Fecha de nacimiento
              - paragraph [ref=f3e37]: "-"
      - generic [ref=f3e39]:
        - heading "Explorar clubes" [level=2] [ref=f3e40]
        - paragraph [ref=f3e41]: Descubre clubes deportivos en tu zona y únete a la comunidad.
        - button "Ver clubes disponibles →" [ref=f3e42]
        - button "Ir a mi club →" [ref=f3e43]
      - button "Cerrar sesión" [ref=f3e45]
    - generic [ref=f3e48]:
      - generic [ref=f3e49]:
        - heading "Invitaciones recibidas" [level=2] [ref=f3e50]
        - paragraph [ref=f3e51]: Aquí verás las invitaciones que te envían los clubes deportivos.
      - generic [ref=f3e52]: No tienes invitaciones por el momento.
```

# Test source

```ts
  228 |             Authorization: `Bearer ${tokenAdmin}`,
  229 |           },
  230 |         },
  231 |       );
  232 | 
  233 |       expect(respuesta.status()).toBe(200);
  234 | 
  235 |       return await respuesta.json();
  236 |     };
  237 | 
  238 |     const solicitudes = await consultarSolicitudes();
  239 | 
  240 |     expect(Array.isArray(solicitudes)).toBe(true);
  241 | 
  242 |     const solicitud = solicitudes.find((s) => s.mensaje === mensaje);
  243 | 
  244 |     expect(solicitud).toBeDefined();
  245 |     expect(solicitud.estado).toBe("pendiente");
  246 |     expect(solicitud.rol).toBe("deportista");
  247 |     expect(Number(solicitud.peso)).toBe(75);
  248 |     expect(Number(solicitud.estatura)).toBe(180);
  249 | 
  250 |     // 7. Acceso al panel administrativo
  251 | 
  252 |     await paginaAdmin.goto("/panel-club");
  253 | 
  254 |     await paginaAdmin
  255 |       .getByRole("button", {
  256 |         name: /Solicitudes/,
  257 |       })
  258 |       .click();
  259 | 
  260 |     const tarjetaSolicitud = paginaAdmin
  261 |       .locator("div")
  262 |       .filter({
  263 |         has: paginaAdmin.getByText(mensaje, {
  264 |           exact: true,
  265 |         }),
  266 |       })
  267 |       .filter({
  268 |         has: paginaAdmin.getByRole("button", {
  269 |           name: "Rechazar",
  270 |           exact: true,
  271 |         }),
  272 |       })
  273 |       .last();
  274 | 
  275 |     await expect(tarjetaSolicitud).toBeVisible();
  276 | 
  277 |     await paginaAdmin.screenshot({
  278 |       path: testInfo.outputPath("06-solicitud-recibida.png"),
  279 |       fullPage: true,
  280 |     });
  281 | 
  282 |     // 8. Rechazar solicitud
  283 | 
  284 |     const rechazo = paginaAdmin.waitForResponse(
  285 |       (response) =>
  286 |         response.url().endsWith(`/clubs/solicitud/${solicitud.id}`) &&
  287 |         response.request().method() === "PUT",
  288 |     );
  289 | 
  290 |     await tarjetaSolicitud
  291 |       .getByRole("button", {
  292 |         name: "Rechazar",
  293 |         exact: true,
  294 |       })
  295 |       .click();
  296 | 
  297 |     const respuestaRechazo = await rechazo;
  298 | 
  299 |     expect(respuestaRechazo.status()).toBe(200);
  300 | 
  301 |     await expect(paginaAdmin.getByText("Solicitud rechazada")).toBeVisible();
  302 | 
  303 |     await paginaAdmin.screenshot({
  304 |       path: testInfo.outputPath("07-solicitud-rechazada.png"),
  305 |       fullPage: true,
  306 |     });
  307 | 
  308 |     await expect(paginaAdmin.getByText(mensaje, { exact: true })).toHaveCount(
  309 |       0,
  310 |     );
  311 | 
  312 |     // 9. Verificar retirada de la solicitud
  313 | 
  314 |     const solicitudesFinales = await consultarSolicitudes();
  315 | 
  316 |     expect(solicitudesFinales.some((s) => s.id === solicitud.id)).toBe(false);
  317 | 
  318 |     // 10. Verificar sesion del solicitante
  319 | 
  320 |     await page.goto("/UserProfile");
  321 | 
  322 |     await expect(
  323 |       page.getByText(solicitante.email, { exact: true }),
  324 |     ).toBeVisible();
  325 | 
  326 |     await expect(
  327 |       page.getByRole("button", { name: /Ir a mi club/ }),
> 328 |     ).toHaveCount(0);
      |       ^ Error: expect(locator).toHaveCount(expected) failed
  329 | 
  330 |     await expect(page.getByRole("link", { name: /Ir a mi club/ })).toHaveCount(
  331 |       0,
  332 |     );
  333 | 
  334 |     await page.screenshot({
  335 |       path: testInfo.outputPath("08-perfil-sin-vinculacion.png"),
  336 |       fullPage: true,
  337 |     });
  338 | 
  339 |     await testInfo.attach("Resultado PIH-05", {
  340 |       body: JSON.stringify(
  341 |         {
  342 |           solicitante: solicitante.email,
  343 |           administrador: administrador.email,
  344 |           clubId: club.id,
  345 |           solicitudId: solicitud.id,
  346 |           registro: true,
  347 |           autenticacion: true,
  348 |           recepcion: true,
  349 |           rechazo: true,
  350 |           solicitudRetirada: true,
  351 |           accesoDesdePerfil: false,
  352 |           verificacionSQL: "pendiente",
  353 |         },
  354 |         null,
  355 |         2,
  356 |       ),
  357 |       contentType: "application/json",
  358 |     });
  359 | 
  360 |     console.log("================================");
  361 |     console.log("HILO PIH-05 COMPLETADO");
  362 |     console.log("Solicitante:", solicitante.email);
  363 |     console.log("Administrador:", administrador.email);
  364 |     console.log("Club ID:", club.id);
  365 |     console.log("Solicitud ID:", solicitud.id);
  366 |     console.log("Registro: CORRECTO");
  367 |     console.log("Autenticacion: CORRECTA");
  368 |     console.log("Recepcion: CORRECTA");
  369 |     console.log("Rechazo: CORRECTO");
  370 |     console.log("Solicitud pendiente: RETIRADA");
  371 |     console.log("Acceso al club desde perfil: NO DISPONIBLE");
  372 |     console.log("Verificacion SQL: PENDIENTE");
  373 |     console.log("================================");
  374 |   } finally {
  375 |     await contextoAdmin.close();
  376 |   }
  377 | });
  378 | 
```