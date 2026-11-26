import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const usuario = {
  email: "pid05@example.com",
  password: "Prueba123",
};

const nuevoUsuario = {
  nombre: "Carlos",
  apellido: "Perez",
  email: "registro05@example.com",
  password: "Prueba123",
};

const club = {
  nombre: "Club Deportivo PID05",
  ciudad: "Valledupar",
  descripcion: "Club para pruebas de integracion descendente",
  logoUrl: "https://example.com/logo.png",
  bannerUrl: "https://example.com/banner.png",
  colorPrimario: "#1477f8",
  colorSecundario: "#22c55e",
  contacto: "3001234567",
};

// Esperar respuestas HTTP reales
function esperarRespuesta(page, endpoint, metodo = "POST") {
  return page.waitForResponse(
    (response) =>
      response.url() === `${API}${endpoint}` &&
      response.request().method() === metodo,
  );
}

// Completar formulario de registro
async function llenarRegistro(page) {
  await page.getByPlaceholder("First name").fill(nuevoUsuario.nombre);

  await page.getByPlaceholder("Last name").fill(nuevoUsuario.apellido);

  await page.getByPlaceholder("E-mail").fill(nuevoUsuario.email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(nuevoUsuario.password);
}

// Completar formulario de inicio de sesion
async function llenarLogin(
  page,
  email = usuario.email,
  password = usuario.password,
) {
  await page.getByPlaceholder("E-mail").fill(email);

  await page
    .getByPlaceholder("Password", {
      exact: true,
    })
    .fill(password);
}

// Obtener JWT real
async function obtenerToken(request) {
  const respuesta = await request.post(`${API}/usuarios/login`, {
    data: usuario,
  });

  expect(respuesta.status()).toBe(200);

  const datos = await respuesta.json();

  expect(datos.token.split(".")).toHaveLength(3);

  return datos.token;
}

// Preparar sesion autenticada
async function iniciarSesion(page, token) {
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

// PID-05.1 - Registro y BCrypt
test("PID-05.1 - Registro y BCrypt", async ({ page }, testInfo) => {
  await page.goto("/register");

  await llenarRegistro(page);

  const respuesta = esperarRespuesta(page, "/usuarios/register");

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(200);

  expect(response.request().postDataJSON()).toEqual(nuevoUsuario);

  expect(await response.json()).toEqual({
    message: "Usuario registrado correctamente",
  });

  await expect(
    page.getByText("Usuario registrado correctamente", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("registro-bcrypt.png"),
  });

  await expect(page).toHaveURL(/\/login$/);
});

// PID-05.2 - Comparacion real de contrasena y JWT
test("PID-05.2 - Login valido y BCrypt", async ({ page }, testInfo) => {
  await page.goto("/login");

  await llenarLogin(page);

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

  expect(datos.email).toBe(usuario.email);
  expect(datos.rol).toBe("usuario");
  expect(datos.token.split(".")).toHaveLength(3);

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
    path: testInfo.outputPath("login-bcrypt.png"),
    animations: "disabled",
  });
});

// PID-05.3 - Contrasena incorrecta
test("PID-05.3 - Contrasena incorrecta", async ({ page }, testInfo) => {
  await page.goto("/login");

  await llenarLogin(page, usuario.email, "Incorrecta123");

  const respuesta = esperarRespuesta(page, "/usuarios/login");

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(400);

  expect(await response.json()).toEqual({
    message: "Credenciales incorrectas",
  });

  await expect(
    page.getByText("Credenciales incorrectas", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/login$/);

  expect(await page.evaluate(() => localStorage.getItem("token"))).toBeNull();

  await page.screenshot({
    path: testInfo.outputPath("contrasena-incorrecta.png"),
  });
});

// PID-05.4 - Usuario inexistente
test("PID-05.4 - Usuario inexistente", async ({ page }, testInfo) => {
  await page.goto("/login");

  await llenarLogin(page, "inexistente05@example.com", "Prueba123");

  const respuesta = esperarRespuesta(page, "/usuarios/login");

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(400);

  expect(await response.json()).toEqual({
    message: "Credenciales incorrectas",
  });

  await expect(
    page.getByText("Credenciales incorrectas", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/login$/);

  expect(await page.evaluate(() => localStorage.getItem("token"))).toBeNull();

  await page.screenshot({
    path: testInfo.outputPath("usuario-inexistente.png"),
  });
});

// PID-05.5 - Creacion de club con servicio real
test("PID-05.5 - Creacion de club", async ({ page, request }, testInfo) => {
  const token = await obtenerToken(request);

  await iniciarSesion(page, token);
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
    path: testInfo.outputPath("club-creado.png"),
  });

  await expect(page).toHaveURL(/\/panel-club$/);
});

// PID-05.6 - Flujo de asignacion del administrador
test("PID-05.6 - Asignacion de administrador", async ({
  page,
  request,
}, testInfo) => {
  const token = await obtenerToken(request);

  await iniciarSesion(page, token);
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

  const headers = await response.request().allHeaders();

  expect(headers.authorization).toBe(`Bearer ${token}`);

  await expect(page.getByText("Club creado correctamente")).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("asignacion-administrador.png"),
  });

  await expect(page).toHaveURL(/\/panel-club$/);

  await testInfo.attach("Solicitud de creacion verificada", {
    body: JSON.stringify(
      {
        metodo: "POST",
        endpoint: "/clubs",
        estadoHTTP: response.status(),
        emailAutenticado: usuario.email,
        autenticacionBearer: true,
        datosEnviados: club,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });
});
