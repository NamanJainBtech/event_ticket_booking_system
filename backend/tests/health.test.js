const express = require('express');
const request = require('supertest');
const app = require('../src/app');
const { errorHandler } = require('../src/middleware/errorHandler');

describe('Backend API & Middleware Setup', () => {
  describe('GET /api/health', () => {
    it('returns HTTP 200 and expected JSON response', async () => {
      const response = await request(app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toMatch(/application\/json/);
      expect(response.body).toEqual({
        status: 'ok',
        service: 'event-ticket-booking-api',
      });
    });
  });

  describe('404 Not Found handling', () => {
    it('returns HTTP 404 for unknown routes', async () => {
      const response = await request(app).get('/api/unknown-route');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        message: 'Route not found: GET /api/unknown-route',
      });
    });
  });

  describe('Error handling middleware', () => {
    function createErrorTestApp() {
      const testApp = express();

      testApp.get('/custom-error', (req, res, next) => {
        const err = new Error('Invalid request payload');
        err.statusCode = 400;
        next(err);
      });

      testApp.get('/unexpected-error', (req, res, next) => {
        next(new Error('Unexpected failure'));
      });

      testApp.use(errorHandler);
      return testApp;
    }

    it('returns the custom statusCode and message when statusCode is set', async () => {
      const testApp = createErrorTestApp();
      const response = await request(testApp).get('/custom-error');

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        message: 'Invalid request payload',
      });
    });

    it('returns HTTP 500 when error has no statusCode', async () => {
      const testApp = createErrorTestApp();
      const response = await request(testApp).get('/unexpected-error');

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        message: 'Unexpected failure',
      });
    });
  });
});
