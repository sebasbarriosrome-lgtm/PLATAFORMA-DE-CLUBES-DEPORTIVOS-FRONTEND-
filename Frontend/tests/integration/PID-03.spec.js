import { test, expect } from "@playwright/test";

const API = "http://localhost:8080";

const usuario = {
  nombre: "Carlos",
  apellido: "Perez",
  email: "pid03@example.com",
  password: "Prueba123",
};

// Esperar respuesta HTTP real
function esperarRespuesta(page, endpoint, metodo = "POST") {
  return page.waitForResponse(
    (response) =>
      response.url() === `${API}${endpoint}` &&
      response.request().method() === metodo,
  );
}

// Completar formulario de registro
async function llenarRegistro(page, email = usuario.email) {
  await page.getByPlaceholder("First name").fill(usuario.nombre);
  await page.getByPlaceholder("Last name").fill(usuario.apellido);
  await page.getByPlaceholder("E-mail").fill(email);
  await page
    .getByPlaceholder("Password", { exact: true })
    .fill(usuario.password);
}

// Completar formulario de inicio de sesion
async function llenarLogin(page, password = usuario.password) {
  await page.getByPlaceholder("E-mail").fill(usuario.email);
  await page.getByPlaceholder("Password", { exact: true }).fill(password);
}

// PID-03.1 - Registro valido
test("PID-03.1 - Registro valido", async ({ page }, testInfo) => {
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

  expect(response.request().postDataJSON()).toEqual(usuario);

  expect(await response.json()).toEqual({
    message: "Usuario registrado correctamente",
  });

  await expect(
    page.getByText("Usuario registrado correctamente", {
      exact: true,
    }),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("registro-valido.png"),
  });

  await expect(page).toHaveURL(/\/login$/);
});

// PID-03.2 - Correo duplicado
test("PID-03.2 - Correo duplicado", async ({ page }, testInfo) => {
  await page.goto("/register");

  await llenarRegistro(page, "duplicado@example.com");

  const respuesta = esperarRespuesta(page, "/usuarios/register");

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(400);

  expect(await response.json()).toEqual({
    message: "El correo ya está registrado",
  });

  await expect(
    page.getByText("El correo ya está registrado", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/register$/);

  await page.screenshot({
    path: testInfo.outputPath("correo-duplicado.png"),
  });
});

// PID-03.3 - Excepcion del servicio
test("PID-03.3 - Error de registro", async ({ page }, testInfo) => {
  await page.goto("/register");

  await llenarRegistro(page, "error@example.com");

  const respuesta = esperarRespuesta(page, "/usuarios/register");

  await page
    .getByRole("button", {
      name: "Create account",
      exact: true,
    })
    .click();

  const response = await respuesta;

  expect(response.status()).toBe(400);

  expect(await response.json()).toEqual({
    message: "Error en el registro",
  });

  await expect(
    page.getByText("Error en el registro", {
      exact: true,
    }),
  ).toBeVisible();

  await expect(page).toHaveURL(/\/register$/);

  await page.screenshot({
    path: testInfo.outputPath("error-registro.png"),
  });
});

// PID-03.4 - Login y generacion real del JWT
test("PID-03.4 - Login valido y JWT", async ({ page }, testInfo) => {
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

  // Comprobar la estructura del JWT
  expect(typeof datos.token).toBe("string");
  expect(datos.token.split(".")).toHaveLength(3);

  await expect(page).toHaveURL(/\/UserProfile$/i);

  const sesion = await page.evaluate(() => ({
    token: localStorage.getItem("token"),
    email: localStorage.getItem("email"),
    rol: localStorage.getItem("rol"),
  }));

  expect(sesion.token).toBe(datos.token);
  expect(sesion.email).toBe(usuario.email);
  expect(sesion.rol).toBe("usuario");

  await expect(
    page.getByText("Carlos Perez", { exact: true }).first(),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("login-valido.png"),
    animations: "disabled",
  });

  await testInfo.attach("Verificacion JWT", {
    body: JSON.stringify(
      {
        estadoHTTP: response.status(),
        email: datos.email,
        rol: datos.rol,
        estructuraJWT: true,
        tokenAlmacenado: sesion.token === datos.token,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });
});

// PID-03.5 - Credenciales incorrectas
test("PID-03.5 - Credenciales incorrectas", async ({ page }, testInfo) => {
  await page.goto("/login");

  await llenarLogin(page, "Incorrecta123");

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

  const token = await page.evaluate(() => localStorage.getItem("token"));

  expect(token).toBeNull();

  await page.screenshot({
    path: testInfo.outputPath("credenciales-incorrectas.png"),
  });
});

// PID-03.6 - Consulta del perfil autenticado
test("PID-03.6 - Perfil autenticado", async ({ page }, testInfo) => {
  await page.goto("/login");

  await llenarLogin(page);

  const respuestaLogin = esperarRespuesta(page, "/usuarios/login");

  const respuestaPerfil = esperarRespuesta(page, "/usuarios/perfil", "GET");

  await page
    .getByRole("button", {
      name: "Entrar",
      exact: true,
    })
    .click();

  const loginResponse = await respuestaLogin;

  expect(loginResponse.status()).toBe(200);

  const login = await loginResponse.json();

  const perfilResponse = await respuestaPerfil;

  expect(perfilResponse.status()).toBe(200);

  const perfil = await perfilResponse.json();

  expect(perfil).toMatchObject({
    name: "Carlos Perez",
    email: usuario.email,
    rol: "usuario",
    telefono: null,
    birthDate: null,
    photoUrl: null,
  });

  const headers = await perfilResponse.request().allHeaders();

  expect(headers.authorization).toBe(`Bearer ${login.token}`);

  await expect(page).toHaveURL(/\/UserProfile$/i);

  await expect(
    page.getByText("Carlos Perez", { exact: true }).first(),
  ).toBeVisible();

  await expect(
    page.getByText(usuario.email, { exact: true }).first(),
  ).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("perfil-autenticado.png"),
    animations: "disabled",
  });

  await testInfo.attach("Respuesta real del perfil", {
    body: JSON.stringify(
      {
        metodo: "GET",
        endpoint: "/usuarios/perfil",
        estadoHTTP: perfilResponse.status(),
        autenticacionBearer: true,
        perfil,
      },
      null,
      2,
    ),
    contentType: "application/json",
  });
});
