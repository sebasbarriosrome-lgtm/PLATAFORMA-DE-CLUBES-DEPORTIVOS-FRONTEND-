# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: PID-06.spec.js >> PID-06 - Integracion completa >> PID-06.6 - Solicitud de ingreso
- Location: tests\integration\PID-06.spec.js:305:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 200
Received: 400
```

# Page snapshot

```yaml
- generic [ref=e4]:
  - generic [ref=e5]:
    - button "← Volver" [ref=e6]
    - generic [ref=e7]: ClubZone
  - generic [ref=e8]:
    - generic [ref=e10]:
      - generic [ref=e11]:
        - heading "Account login" [level=2] [ref=e12]
        - paragraph [ref=e13]: Ingresa tus credenciales y vuelve al sistema
      - generic [ref=e14]:
        - textbox "E-mail" [ref=e16]
        - generic [ref=e18]:
          - textbox "Password" [ref=e19]
          - button [ref=e20]
        - button "Entrar" [ref=e24]
      - paragraph [ref=e25]: ¿No tienes cuenta? Regístrate aquí
    - generic [ref=e38]:
      - generic [ref=e39]: Club
      - generic [ref=e40]: Zone
```

# Test source

```ts
  261 |   // PID-06.5 - Administrador y panel real
  262 |   test("PID-06.5 - Asignacion de administrador", async ({
  263 |     page,
  264 |     request,
  265 |   }, testInfo) => {
  266 |     const token = await obtenerToken(request, administrador);
  267 | 
  268 |     const respuesta = await request.get(`${API}/clubs/panel-club`, {
  269 |       headers: {
  270 |         Authorization: `Bearer ${token}`,
  271 |       },
  272 |     });
  273 | 
  274 |     expect(respuesta.status()).toBe(200);
  275 | 
  276 |     const panel = await respuesta.json();
  277 | 
  278 |     expect(panel.clubId).toBeTruthy();
  279 |     expect(panel.clubNombre).toBe(club.nombre);
  280 | 
  281 |     await iniciarSesion(page, token, administrador);
  282 | 
  283 |     await page.goto("/panel-club");
  284 | 
  285 |     await expect(
  286 |       page
  287 |         .getByText(club.nombre, {
  288 |           exact: true,
  289 |         })
  290 |         .first(),
  291 |     ).toBeVisible();
  292 | 
  293 |     await page.screenshot({
  294 |       path: testInfo.outputPath("panel-administrador.png"),
  295 |       animations: "disabled",
  296 |     });
  297 | 
  298 |     await testInfo.attach("Panel del club real", {
  299 |       body: JSON.stringify(panel, null, 2),
  300 |       contentType: "application/json",
  301 |     });
  302 |   });
  303 | 
  304 |   // PID-06.6 - Solicitud real de deportista
  305 |   test("PID-06.6 - Solicitud de ingreso", async ({
  306 |     page,
  307 |     request,
  308 |   }, testInfo) => {
  309 |     // Registrar un segundo usuario
  310 |     const registro = await registrarUsuario(page, deportista);
  311 | 
  312 |     expect(registro.status()).toBe(200);
  313 | 
  314 |     await expect(page).toHaveURL(/\/login$/);
  315 | 
  316 |     // Obtener el token real del deportista
  317 |     const tokenDeportista = await obtenerToken(request, deportista);
  318 | 
  319 |     // Obtener el identificador real del club
  320 |     const tokenAdmin = await obtenerToken(request, administrador);
  321 | 
  322 |     const respuestaPanel = await request.get(`${API}/clubs/panel-club`, {
  323 |       headers: {
  324 |         Authorization: `Bearer ${tokenAdmin}`,
  325 |       },
  326 |     });
  327 | 
  328 |     expect(respuestaPanel.status()).toBe(200);
  329 | 
  330 |     const panel = await respuestaPanel.json();
  331 | 
  332 |     const solicitud = {
  333 |       clubId: panel.clubId,
  334 |       rol: "deportista",
  335 |       mensaje: "Deseo ingresar al club deportivo",
  336 |       peso: 70,
  337 |       estatura: 175,
  338 |     };
  339 | 
  340 |     // Enviar la solicitud mediante la API real
  341 |     const respuestaSolicitud = await request.post(`${API}/clubs/solicitud`, {
  342 |       headers: {
  343 |         Authorization: `Bearer ${tokenDeportista}`,
  344 |       },
  345 |       data: solicitud,
  346 |     });
  347 | 
  348 |     expect(respuestaSolicitud.status()).toBe(200);
  349 | 
  350 |     expect(await respuestaSolicitud.text()).toBe(
  351 |       "Solicitud enviada correctamente",
  352 |     );
  353 | 
  354 |     // Consultar solicitudes desde el administrador
  355 |     const consulta = await request.get(`${API}/clubs/solicitudes`, {
  356 |       headers: {
  357 |         Authorization: `Bearer ${tokenAdmin}`,
  358 |       },
  359 |     });
  360 | 
> 361 |     expect(consulta.status()).toBe(200);
      |                               ^ Error: expect(received).toBe(expected) // Object.is equality
  362 | 
  363 |     const solicitudes = await consulta.json();
  364 | 
  365 |     expect(solicitudes).toEqual(
  366 |       expect.arrayContaining([
  367 |         expect.objectContaining({
  368 |           rol: "deportista",
  369 |           estado: "pendiente",
  370 |           mensaje: solicitud.mensaje,
  371 |           peso: 70,
  372 |           estatura: 175,
  373 |         }),
  374 |       ]),
  375 |     );
  376 | 
  377 |     await testInfo.attach("Solicitud real registrada", {
  378 |       body: JSON.stringify(
  379 |         {
  380 |           estadoHTTP: respuestaSolicitud.status(),
  381 |           deportista: deportista.email,
  382 |           club: club.nombre,
  383 |           datos: solicitud,
  384 |           solicitudes,
  385 |         },
  386 |         null,
  387 |         2,
  388 |       ),
  389 |       contentType: "application/json",
  390 |     });
  391 | 
  392 |     console.log("Deportista:", deportista.email);
  393 |     console.log("Club ID:", panel.clubId);
  394 |     console.log("Solicitud registrada correctamente");
  395 |   });
  396 | });
  397 | 
```