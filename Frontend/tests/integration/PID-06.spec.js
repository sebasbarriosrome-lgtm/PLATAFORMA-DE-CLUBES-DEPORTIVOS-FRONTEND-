import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";
const codigo = Date.now().toString(36);

const administrador = {
  nombre: "Carlos",
  apellido: "Perez",
  email: `pid06-${codigo}@example.com`,
  password: "Prueba123",
};

const deportista = {
  nombre: "Juan",
  apellido: "Lopez",
  email: `dep06-${codigo}@example.com`,
  password: "Prueba123",
};

const club = {
  nombre: `Club PID06 ${codigo}`,
  ciudad: "Valledupar",
  descripcion: "Club para pruebas de integracion completa",
  logoUrl: "https://example.com/logo.png",
  bannerUrl: "https://example.com/banner.png",
  colorPrimario: "#1477f8",
  colorSecundario: "#22c55e",
  contacto: "3001234567",
};

// Esperar una respuesta HTTP real
function esperarRespuesta(page, endpoint, metodo = "POST") {
  return page.waitForResponse(
    (response) =>
      response.url() === `${API}${endpoint}` &&
      response.request().method() === metodo,
  );
}

// Completar formulario de registro
async function llenarRegistro(page, usuario) {
  await page.getByPlaceholder("First name").fill(usuario.nombre);

  await page.getByPlaceholder("Last name").fill(usuario.apellido);

  await page.getByPlaceholder("E-mail").fill(usuario.email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(usuario.password);
}

// Registrar mediante el frontend
async function registrarUsuario(page, usuario) {
  await page.goto("/register");

  await llenarRegistro(page, usuario);

  const respuesta = esperarRespuesta(page, "/usuarios/register");

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  return await respuesta;
}

// Obtener JWT real
async function obtenerToken(request, usuario) {
  const respuesta = await request.post(`${API}/usuarios/login`, {
    data: {
      email: usuario.email,
      password: usuario.password,
    },
  });

  expect(respuesta.status()).toBe(200);

  const datos = await respuesta.json();

  expect(datos.token.split(".")).toHaveLength(3);

  return datos.token;
}

// Preparar sesion autenticada
async function iniciarSesion(page, token, usuario) {
  await page.addInitScript(
    ({ token, email }) => {
      localStorage.setItem("token", token);
      localStorage.setItem("email", email);
      localStorage.setItem("rol", "usuario");
    },
    {
      token,
      email: usuario.email,
    },
  );
}

// Completar formulario de creacion de club
async function llenarClub(page) {
  await page.locator('[name="nombre"]').fill(club.nombre);

  await page.locator('[name="ciudad"]').fill(club.ciudad);

  await page.locator('[name="contacto"]').fill(club.contacto);

  await page.locator('[name="descripcion"]').fill(club.descripcion);

  await page.locator('[name="urlLogo"]').fill(club.logoUrl);

  await page.locator('[name="urlBanner"]').fill(club.bannerUrl);

  await page.locator('[name="colorPrimario"]').fill(club.colorPrimario);

  await page.locator('[name="colorSecundario"]').fill(club.colorSecundario);
}

// Los escenarios dependen de los registros
// creados en los pasos anteriores
test.describe.serial("PID-06 - Integracion completa", () => {
  // PID-06.1 - Registro real
  test("PID-06.1 - Registro de usuario", async ({ page }, testInfo) => {
    const respuesta = await registrarUsuario(page, administrador);

    expect(respuesta.status()).toBe(200);

    expect(await respuesta.json()).toEqual({
      message: "Usuario registrado correctamente",
    });

    await expect(
      page.getByText("Usuario registrado correctamente", { exact: true }),
    ).toBeVisible();

    await page.screenshot({
      path: testInfo.outputPath("registro-real.png"),
    });

    await expect(page).toHaveURL(/\/login$/);

    console.log("Usuario administrador:", administrador.email);
  });

  // PID-06.2 - Correo duplicado real
  test("PID-06.2 - Correo duplicado", async ({ page }, testInfo) => {
    const respuesta = await registrarUsuario(page, administrador);

    expect(respuesta.status()).toBe(400);

    expect(await respuesta.json()).toEqual({
      message: "El correo ya está registrado",
    });

    await expect(
      page.getByText("El correo ya está registrado", { exact: true }),
    ).toBeVisible();

    await expect(page).toHaveURL(/\/register$/);

    await page.screenshot({
      path: testInfo.outputPath("correo-duplicado.png"),
    });
  });

  // PID-06.3 - Inicio de sesion real
  test("PID-06.3 - Inicio de sesion", async ({ page }, testInfo) => {
    await page.goto("/login");

    await page.getByPlaceholder("E-mail").fill(administrador.email);

    await page
      .getByPlaceholder("Password", {
        exact: true,
      })
      .fill(administrador.password);

    const respuesta = esperarRespuesta(page, "/usuarios/login");

    await page
      .getByRole("button", {
        name: "Entrar",
        exact: true,
      })
      .click();

    const response = await respuesta;

    expect(response.status()).toBe(200);

    const datos = await response.json();

    expect(datos.email).toBe(administrador.email);
    expect(datos.token.split(".")).toHaveLength(3);
    expect(datos.rol).toBe("usuario");

    await expect(page).toHaveURL(/\/UserProfile$/i);

    const token = await page.evaluate(() => localStorage.getItem("token"));

    expect(token).toBe(datos.token);

    await expect(
      page
        .getByText("Carlos Perez", {
          exact: true,
        })
        .first(),
    ).toBeVisible();

    await page.screenshot({
      path: testInfo.outputPath("login-real.png"),
      animations: "disabled",
    });
  });

  // PID-06.4 - Creacion real de club
  test("PID-06.4 - Creacion de club", async ({ page, request }, testInfo) => {
    const token = await obtenerToken(request, administrador);

    await iniciarSesion(page, token, administrador);

    await page.goto("/crear-club");

    await llenarClub(page);

    const respuesta = esperarRespuesta(page, "/clubs");

    await page
      .getByRole("button", {
        name: "Crear club",
        exact: true,
      })
      .click();

    const response = await respuesta;

    expect(response.status()).toBe(200);

    expect(await response.text()).toBe("Club creado correctamente");

    expect(response.request().postDataJSON()).toEqual(club);

    await expect(page.getByText("Club creado correctamente")).toBeVisible();

    await page.screenshot({
      path: testInfo.outputPath("club-creado-real.png"),
    });

    await expect(page).toHaveURL(/\/panel-club$/);

    console.log("Club registrado:", club.nombre);
  });

  // PID-06.5 - Administrador y panel real
  test("PID-06.5 - Asignacion de administrador", async ({
    page,
    request,
  }, testInfo) => {
    const token = await obtenerToken(request, administrador);

    const respuesta = await request.get(`${API}/clubs/panel-club`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    expect(respuesta.status()).toBe(200);

    const panel = await respuesta.json();

    expect(panel.clubId).toBeTruthy();
    expect(panel.clubNombre).toBe(club.nombre);

    await iniciarSesion(page, token, administrador);

    await page.goto("/panel-club");

    await expect(
      page
        .getByText(club.nombre, {
          exact: true,
        })
        .first(),
    ).toBeVisible();

    await page.screenshot({
      path: testInfo.outputPath("panel-administrador.png"),
      animations: "disabled",
    });

    await testInfo.attach("Panel del club real", {
      body: JSON.stringify(panel, null, 2),
      contentType: "application/json",
    });
  });

  // PID-06.6 - Solicitud real de deportista
  test("PID-06.6 - Solicitud de ingreso", async ({
    page,
    request,
  }, testInfo) => {
    // Registrar un segundo usuario
    const registro = await registrarUsuario(page, deportista);

    expect(registro.status()).toBe(200);

    await expect(page).toHaveURL(/\/login$/);

    // Obtener el token real del deportista
    const tokenDeportista = await obtenerToken(request, deportista);

    // Obtener el identificador real del club
    const tokenAdmin = await obtenerToken(request, administrador);

    const respuestaPanel = await request.get(`${API}/clubs/panel-club`, {
      headers: {
        Authorization: `Bearer ${tokenAdmin}`,
      },
    });

    expect(respuestaPanel.status()).toBe(200);

    const panel = await respuestaPanel.json();

    const solicitud = {
      clubId: panel.clubId,
      rol: "deportista",
      mensaje: "Deseo ingresar al club deportivo",
      peso: 70,
      estatura: 175,
    };

    // Enviar la solicitud mediante la API real
    const respuestaSolicitud = await request.post(`${API}/clubs/solicitud`, {
      headers: {
        Authorization: `Bearer ${tokenDeportista}`,
      },
      data: solicitud,
    });

    expect(respuestaSolicitud.status()).toBe(200);

    expect(await respuestaSolicitud.text()).toBe(
      "Solicitud enviada correctamente",
    );

    // Consultar solicitudes desde el administrador
    const consulta = await request.get(`${API}/clubs/solicitudes`, {
      headers: {
        Authorization: `Bearer ${tokenAdmin}`,
      },
    });

    expect(consulta.status()).toBe(200);

    const solicitudes = await consulta.json();

    expect(solicitudes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rol: "deportista",
          estado: "pendiente",
          mensaje: solicitud.mensaje,
          peso: 70,
          estatura: 175,
        }),
      ]),
    );

    await testInfo.attach("Solicitud real registrada", {
      body: JSON.stringify(
        {
          estadoHTTP: respuestaSolicitud.status(),
          deportista: deportista.email,
          club: club.nombre,
          datos: solicitud,
          solicitudes,
        },
        null,
        2,
      ),
      contentType: "application/json",
    });

    console.log("Deportista:", deportista.email);
    console.log("Club ID:", panel.clubId);
    console.log("Solicitud registrada correctamente");
  });
});
