# SPDX-License-Identifier: MIT
# Contratos BDD HTTP, Cabeceras OWASP OSHP y CSP Estricta en Nginx Unprivileged (Karate 1.5.2)

Feature: Contratos BDD HTTP, Cabeceras OWASP OSHP, CSP Estricta y Proxy de EcoFlow Reader UI

  Background:
    * def envBaseUrl = java.lang.System.getenv('UI_BASE_URL')
    * def baseUrl = karate.properties['UI_BASE_URL'] || envBaseUrl || 'http://ui-prod:8080'
    * url baseUrl
    * def getHeader = function(name){ var keys = Object.keys(responseHeaders || {}); for (var i = 0; i < keys.length; i++) { if (keys[i].toLowerCase() == name.toLowerCase()) { var val = responseHeaders[keys[i]]; return val && val.length ? val[0] : ''; } } return ''; }

  @REQ-009 @REQ-010
  Scenario: 1. La ruta raíz entrega HTML5 en español válido y /healthz responde 200 ok
    Given path '/'
    When method get
    Then status 200
    And match header Content-Type contains 'text/html'
    * string htmlBody = response
    * assert htmlBody.toLowerCase().contains('<!doctype html')
    * assert htmlBody.contains('lang="es"')
    * assert htmlBody.contains('id="app"')

    Given path '/healthz'
    When method get
    Then status 200
    And match response contains 'ok'

  @REQ-009 @REQ-010
  Scenario: 2. Nginx inyecta cabeceras OWASP OSHP y CSP estricta sin unsafe-inline
    Given path '/'
    When method get
    Then status 200
    And match header X-Frame-Options == 'DENY'
    And match header X-Content-Type-Options == 'nosniff'
    And match header X-Permitted-Cross-Domain-Policies == 'none'
    And match header Cross-Origin-Opener-Policy == 'same-origin'
    And match header Cross-Origin-Resource-Policy == 'same-origin'
    And match header Referrer-Policy == 'strict-origin-when-cross-origin'
    And match header Permissions-Policy contains 'geolocation=()'
    * def cspBanner = getHeader('Content-Security-Policy')
    * assert cspBanner.contains("default-src 'self'")
    * assert cspBanner.contains("style-src 'self'")
    * assert !cspBanner.contains('unsafe-inline')
    * assert cspBanner.contains("connect-src 'self';")
    * assert cspBanner.contains("frame-ancestors 'none'")

    Given path '/index.html'
    When method get
    Then status 200
    * def indexCache = getHeader('Cache-Control').toLowerCase()
    * assert indexCache.contains('no-store')

  @REQ-010
  Scenario: 3. Fallback SPA responde 200 sin filtrar versión de Nginx ni secretos en el HTML
    Given path '/panel'
    When method get
    Then status 200
    And match header Content-Type contains 'text/html'
    * def serverBanner = getHeader('Server')
    * assert !serverBanner.contains('nginx/')
    * string pageText = response
    * assert !pageText.contains('Traceback')
    * assert !pageText.contains('R331ZABASH2L2360')

  @REQ-010
  Scenario: 4. Favicon SVG se sirve con CORP cross-origin
    Given path '/favicon.svg'
    When method get
    Then status 200
    And match header Cross-Origin-Resource-Policy == 'cross-origin'
