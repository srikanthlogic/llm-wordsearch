import { describe, it, expect, vi, beforeEach } from 'vitest';

import { generateGameLevels, proposeCorpusEntries, testAIConnection } from '../../services/geminiService';
import { AIProvider, AIProviderSettings, BYOLLMSettings, AILogType } from '../../types';

// Mock the prompts module
vi.mock('../../prompts', () => ({
  getOpenAIGameGenerationMessages: vi.fn(() => [
    { role: 'system', content: 'You are a puzzle creator.' },
    { role: 'user', content: 'Create a word search puzzle.' }
  ]),
  // #190: proposeCorpusEntries builds its messages through this factory.
  getCorpusProposalMessages: vi.fn(() => [
    { role: 'system', content: 'You are a vocabulary curator.' },
    { role: 'user', content: 'Propose corpus entries.' }
  ])
}));

describe('GeminiService', () => {
  // This test suite covers the GeminiService module, which handles AI-powered game level generation and connection testing.
  // It includes mocking of external dependencies like fetch and prompts to ensure isolated testing.
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generateGameLevels', () => {
    // This test suite covers the generateGameLevels function, which generates word search levels using AI providers.
    // Tests include provider selection, API interactions, response parsing, error handling, and edge cases.
    // Important for ensuring reliable game generation across different configurations.

    it('should use community provider when no custom LLM is provided', async () => {
      // Test basic functionality with community provider.
      // Setup: Mock successful API response with valid levels.
      // Assertion: Correct levels returned, no errors.
      // Important: Verifies default provider behavior.
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  {
                    level: 1,
                    words: [
                      { word: 'CAT', hint: 'A small furry pet' },
                      { word: 'DOG', hint: 'A loyal companion' }
                    ]
                  }
                ]
              })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'animals',
        wordCount: 2,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toHaveLength(2);
      expect(result[0][0]).toEqual({ word: 'CAT', hint: 'A small furry pet' });
      expect(result[0][1]).toEqual({ word: 'DOG', hint: 'A loyal companion' });
    });

    it('should use custom LLM settings when provided', async () => {
      // Test custom BYOLLM provider configuration.
      // Setup: Provide custom settings, mock API response.
      // Assertion: Correct API call with custom headers and URL.
      // Important: Verifies user-provided LLM integration.
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  {
                    level: 1,
                    words: [
                      { word: 'HELLO', hint: 'A greeting' }
                    ]
                  }
                ]
              })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const customSettings: BYOLLMSettings = {
        providerName: 'Custom OpenAI',
        apiKey: 'custom-key',
        baseURL: 'https://api.openai.com/v1',
        modelName: 'gpt-3.5-turbo'
      };

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.BYOLLM,
        byollm: customSettings
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'greetings',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toHaveLength(1);
      expect(result[0][0]).toEqual({ word: 'HELLO', hint: 'A greeting' });
      expect(fetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Authorization': 'Bearer custom-key'
          })
        })
      );
    });

    it('should route community provider through the proxy', async () => {

      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  {
                    level: 1,
                    words: [
                      { word: 'PROXY', hint: 'A middleman' }
                    ]
                  }
                ]
              })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      await generateGameLevels({
        theme: 'technology',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(fetch).toHaveBeenCalledWith(
        '/api/llm-proxy',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json'
          })
        })
      );

    });

    it('aligns a stale community model to the server allowlist before calling the proxy (#56)', async () => {
      const proxyResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  { level: 1, words: [{ word: 'CAT', hint: 'A small furry pet' }] }
                ]
              })
            }
          }]
        })
      };

      const fetchMock = vi.fn(async (url: unknown, _init?: unknown) => {
        if (String(url).endsWith('/allowed-models')) {
          return new Response(
            JSON.stringify({ models: ['vendor/allowed-model'], default: 'vendor/allowed-model' }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        return proxyResponse;
      });
      global.fetch = fetchMock as unknown as typeof fetch;

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community,
        communityModel: 'google/gemini-2.5-flash:free'
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'animals',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toHaveLength(1);
      const proxyCall = fetchMock.mock.calls.find(c => String(c[0]) === '/api/llm-proxy');
      expect(proxyCall).toBeDefined();
      const sentBody = JSON.parse((proxyCall![1] as { body: string }).body);
      expect(sentBody.model).toBe('vendor/allowed-model');
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({ type: AILogType.Warning })
      );
    });

    it('should handle API errors gracefully', async () => {
      const mockResponse = {
        ok: false,
        status: 500,
        text: () => Promise.resolve('Internal Server Error')
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'animals',
        wordCount: 2,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toEqual([]);
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          status: 'error',
          message: expect.stringContaining('ERROR: API request failed with status 500')
        })
      );
    });

    it('should sanitize words correctly', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  {
                    level: 1,
                    words: [
                      { word: ' cat dog ', hint: 'Multiple words with spaces' },
                      { word: 'hello world', hint: 'Words with space' },
                      { word: 'VALID', hint: 'Already valid' }
                    ]
                  }
                ]
              })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 3,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result[0]).toEqual([
        { word: 'CATDOG', hint: 'Multiple words with spaces' },
        { word: 'HELLOWORLD', hint: 'Words with space' },
        { word: 'VALID', hint: 'Already valid' }
      ]);
    });

    it('dedupes duplicate words within a level (#24)', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [{
                  level: 1,
                  words: [
                    { word: 'CAT', hint: 'First cat' },
                    { word: 'cat', hint: 'Duplicate, case variant' },
                    { word: 'c at', hint: 'Duplicate with space' },
                    { word: 'DOG', hint: 'Unique' }
                  ]
                }]
              })
            }
          }]
        })
      };
      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 2,
        levelCount: 1,
        onLog: vi.fn(),
        aiSettings: { provider: AIProvider.Community },
        language: 'en'
      });

      expect(result[0]).toEqual([
        { word: 'CAT', hint: 'First cat' },
        { word: 'DOG', hint: 'Unique' }
      ]);
    });

    it('keeps identical words across different levels (#24)', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  { level: 1, words: [{ word: 'CAT', hint: 'Level one cat' }] },
                  { level: 2, words: [{ word: 'CAT', hint: 'Level two cat' }] }
                ]
              })
            }
          }]
        })
      };
      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 1,
        levelCount: 2,
        onLog: vi.fn(),
        aiSettings: { provider: AIProvider.Community },
        language: 'en'
      });

      expect(result[0]).toEqual([{ word: 'CAT', hint: 'Level one cat' }]);
      expect(result[1]).toEqual([{ word: 'CAT', hint: 'Level two cat' }]);
    });

    it('should apply language-specific model overrides', async () => {
      // Set up language map in environment
      const originalLanguageMap = process.env.LANGUAGE_MODEL_MAP;
      process.env.LANGUAGE_MODEL_MAP = JSON.stringify({
        'es': { 'model': 'spanish-model', 'baseURL': 'https://spanish-api.com/v1' }
      });

      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  {
                    level: 1,
                    words: [
                      { word: 'HOLA', hint: 'Un saludo' }
                    ]
                  }
                ]
              })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const customSettings: BYOLLMSettings = {
        providerName: 'Custom',
        apiKey: 'test-key',
        baseURL: 'https://api.openai.com/v1',
        modelName: 'gpt-3.5-turbo'
      };

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.BYOLLM,
        byollm: customSettings
      };

      const mockLog = vi.fn();
      await generateGameLevels({
        theme: 'greetings',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'es'
      });

      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'info',
          status: 'success',
          message: expect.stringContaining("Language-specific model override applied for 'es'")
        })
      );

      // Restore original value
      process.env.LANGUAGE_MODEL_MAP = originalLanguageMap;
    });

    // Test for invalid JSON in AI response content
    // This test ensures that when the AI returns invalid JSON, the function handles it gracefully by logging an error and returning an empty array.
    // Important for robustness against malformed AI responses.
    it('should handle invalid JSON in AI response content', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: 'invalid json {'
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toEqual([]);
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          status: 'error',
          message: expect.stringContaining('Failed to parse AI response JSON')
        })
      );
    });

    // Test for empty levels array in response
    // Ensures that if AI returns no levels, the function throws an error as expected.
    // Covers edge case where AI fails to generate any content.
    it('should handle empty levels array', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({ levels: [] })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toEqual([]);
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          status: 'error',
          message: expect.stringContaining('AI response did not contain valid level data')
        })
      );
    });

    // Test for levels with no valid words after sanitization
    // Ensures words that become empty strings are filtered out.
    // Important for data integrity.
    it('should filter out empty words after sanitization', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  {
                    level: 1,
                    words: [
                      { word: '   ', hint: 'Empty word' },
                      { word: 'VALID', hint: 'Valid word' }
                    ]
                  }
                ]
              })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 2,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result[0]).toEqual([
        { word: 'VALID', hint: 'Valid word' }
      ]);
    });

    // Test for multiple levels and sorting
    // Ensures levels are sorted by level number even if AI returns them out of order.
    // Covers multi-level game generation.
    it('should sort levels correctly', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: JSON.stringify({
                levels: [
                  {
                    level: 3,
                    words: [{ word: 'LEVEL3', hint: 'Third level' }]
                  },
                  {
                    level: 1,
                    words: [{ word: 'LEVEL1', hint: 'First level' }]
                  }
                ]
              })
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 1,
        levelCount: 2,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toHaveLength(2);
      expect(result[0][0].word).toBe('LEVEL1');
      expect(result[1][0].word).toBe('LEVEL3');
    });

    // Test for missing choices in response
    // Ensures proper error handling when API response lacks choices array.
    // Covers API response validation.
    it('should handle missing choices in response', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({})
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toEqual([]);
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          status: 'error',
          message: 'ERROR: Invalid AI response format: \'choices\' field is missing or empty.'
        })
      );
    });

    // Test for empty content in message
    // Ensures handling of empty content from AI.
    // Covers edge case in response parsing.
    it('should handle empty content in message', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: {
              content: ''
            }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toEqual([]);
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          status: 'error',
          message: 'ERROR: Received an empty \'content\' from the AI provider.'
        })
      );
    });

    // Test for network errors during fetch
    // Ensures fetch rejections are handled gracefully.
    // Important for network reliability.
    it('should handle network errors', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network failure'));

      const aiSettings: AIProviderSettings = {
        provider: AIProvider.Community
      };

      const mockLog = vi.fn();
      const result = await generateGameLevels({
        theme: 'test',
        wordCount: 1,
        levelCount: 1,
        onLog: mockLog,
        aiSettings,
        language: 'en'
      });

      expect(result).toEqual([]);
      expect(mockLog).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          status: 'error',
          message: expect.stringContaining('Network failure')
        })
      );
    });
  });

  describe('testAIConnection', () => {
    // This test suite covers the testAIConnection function, which validates AI provider connections.
    // Tests include successful connections, error handling, proxy usage, and network issues.
    // Important for ensuring users can verify their LLM configurations.

    it('should successfully test connection with valid settings', async () => {
      // Test successful connection test.
      // Setup: Mock successful API response.
      // Assertion: No error thrown.
      // Important: Verifies basic connection functionality.
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: { content: 'Hello!' }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings)).resolves.toBeUndefined();
    });

    it('should throw error for missing required fields (direct connection)', async () => {
      const incompleteSettings: Partial<BYOLLMSettings> = {
        providerName: 'Test Provider',
        // Missing apiKey, baseURL, modelName
      };

      await expect(testAIConnection(incompleteSettings as BYOLLMSettings))
        .rejects.toThrow('Base URL and Model Name are required. API Key is also required for direct (non-proxy) connections.');
    });

    it('should allow proxy connections without an API key (community provider)', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{ message: { content: 'Hello!' } }]
        })
      };
      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const settings: BYOLLMSettings = {
        providerName: 'Community Provider',
        apiKey: '',
        baseURL: 'https://openrouter.ai/api/v1',
        modelName: 'google/gemini-2.5-flash',
        useProxy: true
      };

      await expect(testAIConnection(settings)).resolves.toBeUndefined();
      expect(fetch).toHaveBeenCalledWith(
        '/api/llm-proxy',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('should still require API key for direct connections', async () => {
      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: '',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model',
        useProxy: false
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('API Key is also required for direct');
    });

    it('should handle API errors in connection test', async () => {
      const mockResponse = {
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: () => Promise.resolve('{"error": {"message": "Invalid API key"}}')
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'invalid-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('API request failed with status 401 (Unauthorized)');
    });

    it('should handle network errors in connection test', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('Network error during connection test: Network error');
    });

    it('should NEVER use proxy for user-supplied BYO providers', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{
            message: { content: 'Hello!' }
          }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'a-custom-user-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model',
        useProxy: false
      };

      await testAIConnection(settings);

      // Should make a direct call, not use the proxy
      expect(fetch).toHaveBeenCalledWith(
        'https://api.test.com/v1/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Authorization': `Bearer ${settings.apiKey}`
          })
        })
      );
    });

    it('should route community provider through proxy in connection test', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          choices: [{ message: { content: 'Hello!' } }]
        })
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const settings: BYOLLMSettings = {
        providerName: 'Community (OpenRouter)',
        apiKey: '',
        baseURL: 'https://openrouter.ai/api/v1',
        modelName: 'google/gemini-2.5-flash:free',
        useProxy: true
      };

      await testAIConnection(settings);

      expect(fetch).toHaveBeenCalledWith(
        '/api/llm-proxy',
        expect.objectContaining({ method: 'POST' })
      );
    });

    // Test for empty response from API
    // Ensures handling when API returns no response body.
    // Covers edge case in connection testing.
    it('should handle empty response in connection test', async () => {
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve(null)
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings)).resolves.toBeUndefined();
    });

    // Test for malformed error JSON in API response
    // Ensures error parsing handles invalid JSON gracefully.
    // Important for error message display.
    it('should handle malformed error JSON in connection test', async () => {
      const mockResponse = {
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        text: () => Promise.resolve('not json')
      };

      global.fetch = vi.fn().mockResolvedValue(mockResponse);

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('API request failed with status 400 (Bad Request).\nRaw Response: not json');
    });

    // #190 branch coverage: timeout / unknown-error mapping and the
    // provider-error rendering branches of the !ok path.
    it('maps an AbortError to the timeout message', async () => {
      global.fetch = vi.fn().mockRejectedValue(new DOMException('The operation was aborted', 'AbortError'));

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('The AI request timed out. Please try again.');
    });

    it('maps a non-Error throw to the unknown network error message', async () => {
      global.fetch = vi.fn().mockRejectedValue('boom-weird');

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('An unknown network error occurred during the connection test.');
    });

    it('surfaces the provider message from a structured error body', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: () => Promise.resolve('{"error": {"message": "Invalid API key"}}'),
      });

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('Provider Message: Invalid API key');
    });

    it('falls back to the raw body when the error JSON has no provider message', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        statusText: 'Unprocessable Entity',
        text: () => Promise.resolve('{"detail": "model not found"}'),
      });

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow('Raw Response: {"detail": "model not found"}');
    });

    it('truncates an oversized non-JSON error body', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        text: () => Promise.resolve('x'.repeat(250)),
      });

      const settings: BYOLLMSettings = {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model'
      };

      await expect(testAIConnection(settings))
        .rejects.toThrow(`Raw Response: ${'x'.repeat(200)}...`);
    });
  });

  // #190: proposeCorpusEntries (LLM-assisted authoring, spec §4) had zero
  // coverage. BYOLLM settings keep these tests off the community allowlist
  // alignment path, which needs its own fetch mocks.
  describe('proposeCorpusEntries', () => {
    const byollm = (): AIProviderSettings => ({
      provider: AIProvider.BYOLLM,
      byollm: {
        providerName: 'Test Provider',
        apiKey: 'test-key',
        baseURL: 'https://api.test.com/v1',
        modelName: 'test-model',
      } as BYOLLMSettings,
    });

    const entry = (term: string) => ({
      term,
      gloss: `Gloss for ${term}.`,
      context: `Context for ${term}.`,
      usage: `Use ${term} in a prompt.`,
      related: ['interchange'],
    });

    function mockContent(content: string) {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ choices: [{ message: { content } }] }),
      });
    }

    const errorLogs = (mockLog: ReturnType<typeof vi.fn>) =>
      mockLog.mock.calls.map(([logged]) => logged).filter((l: { type: string }) => l.type === AILogType.Error);
    const warningLogs = (mockLog: ReturnType<typeof vi.fn>) =>
      mockLog.mock.calls.map(([logged]) => logged).filter((l: { type: string }) => l.type === AILogType.Warning);

    it('returns the validated proposals from a well-formed response', async () => {
      mockContent(JSON.stringify({ entries: [entry('interchange'), entry('settlement')] }));
      const onLog = vi.fn();

      const result = await proposeCorpusEntries({
        theme: 'payments', locale: 'en', count: 2, onLog, aiSettings: byollm(),
      });

      expect(result.map(e => e.term)).toEqual(['interchange', 'settlement']);
      expect(result[0]).toEqual({
        term: 'interchange',
        gloss: 'Gloss for interchange.',
        context: 'Context for interchange.',
        usage: 'Use interchange in a prompt.',
        related: ['interchange'],
      });
      expect(errorLogs(onLog)).toHaveLength(0);
    });

    it('drops invalid and duplicate entries, keeping the usable ones and warning', async () => {
      mockContent(JSON.stringify({
        entries: [
          entry('interchange'),
          { ...entry('two words'), term: 'two words' },
          entry('interchange'),
        ],
      }));
      const onLog = vi.fn();

      const result = await proposeCorpusEntries({
        theme: 'payments', locale: 'en', count: 3, onLog, aiSettings: byollm(),
      });

      expect(result.map(e => e.term)).toEqual(['interchange']);
      const warnings = warningLogs(onLog);
      expect(warnings).toHaveLength(1);
      expect(warnings[0].message).toContain('Proposal parsing dropped/flagged entries:');
      expect(warnings[0].message).toContain('not grid-placeable');
    });

    it('returns [] and warns when the response has no JSON payload', async () => {
      mockContent('Sure! Here are some words about payments, with no JSON.');
      const onLog = vi.fn();

      const result = await proposeCorpusEntries({
        theme: 'payments', locale: 'en', count: 2, onLog, aiSettings: byollm(),
      });

      expect(result).toEqual([]);
      expect(warningLogs(onLog)[0]?.message).toContain('No JSON payload found');
    });

    it('returns [] and logs an error on a non-2xx provider response', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        text: () => Promise.resolve('upstream exploded'),
      });
      const onLog = vi.fn();

      const result = await proposeCorpusEntries({
        theme: 'payments', locale: 'en', count: 2, onLog, aiSettings: byollm(),
      });

      expect(result).toEqual([]);
      const errors = errorLogs(onLog);
      // chatCompletion logs the raw status first; the proposeCorpusEntries
      // catch then logs the surfaced ERROR: line the AuthorView shows.
      expect(errors[0]?.message).toContain('502');
      expect(errors.some((l: { message: string }) => l.message.startsWith('ERROR:'))).toBe(true);
    });

    it('returns [] and logs an error when the network throws', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('socket hang up'));
      const onLog = vi.fn();

      const result = await proposeCorpusEntries({
        theme: 'payments', locale: 'en', count: 2, onLog, aiSettings: byollm(),
      });

      expect(result).toEqual([]);
      expect(errorLogs(onLog)[0]?.message).toContain('socket hang up');
    });

    it('returns [] and logs an error when the provider returns no choices', async () => {
      global.fetch = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
      const onLog = vi.fn();

      const result = await proposeCorpusEntries({
        theme: 'payments', locale: 'en', count: 2, onLog, aiSettings: byollm(),
      });

      expect(result).toEqual([]);
      expect(errorLogs(onLog)[0]?.message).toContain("missing 'choices'");
    });
  });
});