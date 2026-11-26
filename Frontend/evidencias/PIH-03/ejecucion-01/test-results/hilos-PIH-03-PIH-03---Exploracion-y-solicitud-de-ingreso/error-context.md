# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: hilos\PIH-03.spec.js >> PIH-03 - Exploracion y solicitud de ingreso
- Location: tests\integration\hilos\PIH-03.spec.js:79:1

# Error details

```
Test timeout of 90000ms exceeded.
```

```
Error: locator.selectOption: Test timeout of 90000ms exceeded.
Call log:
  - waiting for getByLabel('Rol', { exact: true })

```

# Page snapshot

```yaml
- generic [ref=f2e4]:
  - generic [ref=f2e5]:
    - button "← Volver" [ref=f2e6]
    - generic [ref=f2e7]: ClubZone
  - banner [ref=f2e8]:
    - link "CZ ClubZone" [ref=f2e10] [cursor=pointer]:
      - /url: /
      - generic [ref=f2e11]: CZ
      - text: ClubZone
  - main [ref=f2e12]:
    - generic [ref=f2e16]:
      - generic [ref=f2e20]:
        - heading "Club PIH02 mwy143dd" [level=1] [ref=f2e21]
        - paragraph [ref=f2e22]: 📍 Valledupar
      - paragraph [ref=f2e23]: Club para pruebas de integracion basadas en hilos
      - generic [ref=f2e24]:
        - generic [ref=f2e25]:
          - paragraph [ref=f2e26]: Teléfono
          - paragraph [ref=f2e27]: "3001234567"
        - generic [ref=f2e28]:
          - paragraph [ref=f2e29]: Estado
          - paragraph [ref=f2e30]: Activo
      - generic [ref=f2e31]:
        - heading "Horarios de entrenamiento" [level=2] [ref=f2e32]
        - generic [ref=f2e33]:
          - generic [ref=f2e34]: "Filtrar:"
          - combobox [ref=f2e35]:
            - option "Todos" [selected]
        - paragraph [ref=f2e36]: No hay horarios publicados aún.
      - button "Solicitar ingreso" [active] [ref=f2e37]
  - generic [ref=f2e39]:
    - generic [ref=f2e40]:
      - generic [ref=f2e41]:
        - paragraph [ref=f2e42]: Solicitud de ingreso
        - heading "Únete al club Club PIH02 mwy143dd" [level=2] [ref=f2e43]
        - paragraph [ref=f2e44]: Completa los datos necesarios para enviar tu solicitud.
      - button "Cerrar" [ref=f2e45]
    - generic [ref=f2e46]:
      - generic [ref=f2e47]:
        - text: Rol
        - combobox "Rol" [ref=f2e48]:
          - option "Selecciona rol" [selected]
          - option "Deportista"
          - option "Entrenador"
      - generic [ref=f2e49]:
        - text: Mensaje
        - textbox "Mensaje" [ref=f2e50]:
          - /placeholder: Escribe un mensaje para el club
    - generic [ref=f2e51]:
      - button "Cancelar" [ref=f2e52]
      - button "Enviar solicitud" [ref=f2e53]
```

# Test source

```ts
  144 | 
  145 |   await page.goto("/clubs");
  146 | 
  147 |   const directorioResponse = await directorio;
  148 | 
  149 |   expect(directorioResponse.status()).toBe(200);
  150 | 
  151 |   await expect(
  152 |     page.getByRole("heading", {
  153 |       name: "Directorio de clubes",
  154 |     }),
  155 |   ).toBeVisible();
  156 | 
  157 |   await page.screenshot({
  158 |     path: testInfo.outputPath("03-directorio-clubes.png"),
  159 |     animations: "disabled",
  160 |   });
  161 | 
  162 |   // PASO 4 - Buscar el club
  163 | 
  164 |   await page.getByPlaceholder("Buscar...").fill(club.nombre);
  165 | 
  166 |   const tarjeta = page.locator("article").filter({
  167 |     has: page.getByRole("heading", {
  168 |       name: club.nombre,
  169 |       exact: true,
  170 |     }),
  171 |   });
  172 | 
  173 |   await expect(tarjeta).toHaveCount(1);
  174 |   await expect(tarjeta).toBeVisible();
  175 | 
  176 |   await expect(
  177 |     tarjeta.getByText("activo", {
  178 |       exact: true,
  179 |     }),
  180 |   ).toBeVisible();
  181 | 
  182 |   await page.screenshot({
  183 |     path: testInfo.outputPath("04-club-localizado.png"),
  184 |     animations: "disabled",
  185 |   });
  186 | 
  187 |   // PASO 5 - Consultar informacion del club
  188 | 
  189 |   const detalle = esperarRespuesta(page, `/clubs/slug/${club.slug}`, "GET");
  190 | 
  191 |   await tarjeta
  192 |     .getByRole("link", {
  193 |       name: "Ver club",
  194 |     })
  195 |     .click();
  196 | 
  197 |   const detalleResponse = await detalle;
  198 | 
  199 |   expect(detalleResponse.status()).toBe(200);
  200 | 
  201 |   const datosClub = await detalleResponse.json();
  202 | 
  203 |   expect(Number(datosClub.id)).toBe(club.id);
  204 |   expect(datosClub.nombre).toBe(club.nombre);
  205 | 
  206 |   await expect(
  207 |     page.getByRole("heading", {
  208 |       name: club.nombre,
  209 |       exact: true,
  210 |     }),
  211 |   ).toBeVisible();
  212 | 
  213 |   await expect(
  214 |     page.getByText("3001234567", {
  215 |       exact: true,
  216 |     }),
  217 |   ).toBeVisible();
  218 | 
  219 |   await page.screenshot({
  220 |     path: testInfo.outputPath("05-vista-del-club.png"),
  221 |     animations: "disabled",
  222 |     fullPage: true,
  223 |   });
  224 | 
  225 |   // PASO 6 - Completar solicitud deportiva
  226 | 
  227 |   await page
  228 |     .getByRole("button", {
  229 |       name: "Solicitar ingreso",
  230 |       exact: true,
  231 |     })
  232 |     .click();
  233 | 
  234 |   await expect(
  235 |     page.getByRole("heading", {
  236 |       name: `Únete al club ${club.nombre}`,
  237 |     }),
  238 |   ).toBeVisible();
  239 | 
  240 |   await page
  241 |     .getByLabel("Rol", {
  242 |       exact: true,
  243 |     })
> 244 |     .selectOption("deportista");
      |      ^ Error: locator.selectOption: Test timeout of 90000ms exceeded.
  245 | 
  246 |   await page
  247 |     .getByPlaceholder("Escribe un mensaje para el club")
  248 |     .fill(solicitud.mensaje);
  249 | 
  250 |   await page.locator('select[name="peso"]').selectOption("70");
  251 | 
  252 |   await page.locator('select[name="estatura"]').selectOption("175");
  253 | 
  254 |   await page.screenshot({
  255 |     path: testInfo.outputPath("06-formulario-solicitud.png"),
  256 |     animations: "disabled",
  257 |   });
  258 | 
  259 |   // PASO 7 - Enviar solicitud real
  260 | 
  261 |   const envio = esperarRespuesta(page, "/clubs/solicitud", "POST");
  262 | 
  263 |   await page
  264 |     .getByRole("button", {
  265 |       name: "Enviar solicitud",
  266 |       exact: true,
  267 |     })
  268 |     .click();
  269 | 
  270 |   const envioResponse = await envio;
  271 | 
  272 |   expect(envioResponse.status()).toBe(200);
  273 | 
  274 |   expect(envioResponse.request().postDataJSON()).toEqual(solicitud);
  275 | 
  276 |   const headers = await envioResponse.request().allHeaders();
  277 | 
  278 |   expect(headers.authorization).toBe(`Bearer ${tokenDeportista}`);
  279 | 
  280 |   await expect(
  281 |     page.getByText("Solicitud enviada", {
  282 |       exact: true,
  283 |     }),
  284 |   ).toBeVisible();
  285 | 
  286 |   await page.screenshot({
  287 |     path: testInfo.outputPath("07-solicitud-enviada.png"),
  288 |     animations: "disabled",
  289 |   });
  290 | 
  291 |   // PASO 8 - Cambiar al administrador
  292 | 
  293 |   await page.evaluate(() => {
  294 |     localStorage.clear();
  295 |     sessionStorage.clear();
  296 |   });
  297 | 
  298 |   const tokenAdmin = await iniciarSesion(page, administrador);
  299 | 
  300 |   expect(tokenAdmin).not.toBe(tokenDeportista);
  301 | 
  302 |   await page.goto("/panel-club");
  303 | 
  304 |   await expect(
  305 |     page
  306 |       .getByText(club.nombre, {
  307 |         exact: true,
  308 |       })
  309 |       .first(),
  310 |   ).toBeVisible();
  311 | 
  312 |   // PASO 9 - Consultar solicitudes recibidas
  313 | 
  314 |   const consulta = await page.request.get(`${API}/clubs/solicitudes`, {
  315 |     headers: {
  316 |       Authorization: `Bearer ${tokenAdmin}`,
  317 |     },
  318 |   });
  319 | 
  320 |   expect(consulta.status()).toBe(200);
  321 | 
  322 |   const solicitudes = await consulta.json();
  323 | 
  324 |   expect(Array.isArray(solicitudes)).toBe(true);
  325 | 
  326 |   const recibida = solicitudes.find(
  327 |     (s) =>
  328 |       s.nombre === deportista.nombre &&
  329 |       s.mensaje === solicitud.mensaje &&
  330 |       s.rol === "deportista" &&
  331 |       s.estado === "pendiente" &&
  332 |       Number(s.peso) === solicitud.peso &&
  333 |       Number(s.estatura) === solicitud.estatura,
  334 |   );
  335 | 
  336 |   expect(recibida).toBeDefined();
  337 |   expect(recibida.id).toBeTruthy();
  338 | 
  339 |   // Guardar evidencia de la API real
  340 | 
  341 |   await testInfo.attach("Solicitud recibida por administrador", {
  342 |     body: JSON.stringify(
  343 |       {
  344 |         usuario: deportista.email,
```