import React from 'react'
import {screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {http, HttpResponse} from 'msw'
import {setupServer} from 'msw/node'
import '@testing-library/jest-dom'
import {renderWithProviders} from "./utils/test-utils"
import {describe, expect, test, beforeAll, afterAll, afterEach, vi} from 'vitest'
import CourseCalendars from "./ContextCalendars"

const server = setupServer(
  http.get('*/api/imports', () => {
    return HttpResponse.json({
      content: [],
      totalPages: 1,
      totalElements: 0,
      size: 0,
      number: 0
    })
  }),
  http.get('*/api/v1/courses/1/sections', () => {
    return HttpResponse.json([])
  })
)

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe("course calendars", () => {
    test('renders no imports when no data exists', async () => {
        renderWithProviders(
            <CourseCalendars
                token='token'
                contextType='course'
                courseName='Course Name'
                courseId={1}
                proxyServer=''
                calendarServer=''
                canvasBaseUrl='https://canvas.instructure.com'
            />,
          {
            preloadedState: {
              lti: {server: ''}
            }
          }
        )
        const formSubmit = vi.fn()
        await screen.findByRole('heading', {name: 'Import File'})
        await screen.findByRole('heading', {name: 'No previous imports found'})
    })

  test('renders import details when data exists', async () => {
      server.use(
          http.get('*/api/imports', () => {
              return HttpResponse.json({
                  content: [{
                      id: 1,
                      calendarImport: {
                          user: { name: 'Test User' },
                          filename: 'test.csv',
                          destinationName: 'Test Section',
                          created: '2024-01-01T12:00:00Z',
                          type: 'CSV',
                          load: { status: 'COMPLETED', lastMessage: 'Success' }
                      }
                  }],
                  totalPages: 1,
                  totalElements: 1,
                  size: 10,
                  number: 0
              })
          })
      )

      renderWithProviders(
          <CourseCalendars
              token='token'
              contextType='course'
              courseName='Course Name'
              courseId={1}
              proxyServer=''
              calendarServer='http://test-server'
              canvasBaseUrl='https://canvas.instructure.com'
          />,
          {
              preloadedState: {
                  lti: {server: ''}
              }
          }
      )

      expect(await screen.findByText(/Test User imported/)).toBeInTheDocument()
      expect(await screen.findByText('test.csv')).toBeInTheDocument()
      expect(await screen.findByText(/into the section: Test Section/)).toBeInTheDocument()
      expect(await screen.findByText(/Created:/)).toBeInTheDocument()
  })

  test('loads course sections', async () => {
    server.use(
      http.get('*/api/v1/courses/1/sections', () => {
        return HttpResponse.json([{id: 42, name: 'Test Section'}])
      })
    )

    renderWithProviders(
      <CourseCalendars
        token='token'
        contextType='course'
        courseName='Course Name'
        courseId={1}
        proxyServer=''
        calendarServer=''
        canvasBaseUrl='https://canvas.instructure.com'
      />,
      {
        preloadedState: {
          lti: {server: ''}
        }
      }
    )

    const user = userEvent.setup()
    await user.click(await screen.findByRole('combobox', {name: 'Section'}))
    expect(await screen.findByText('Section: Test Section')).toBeInTheDocument()
  })

  test('loads later pages of historic imports', async () => {
    const requestedPages = []
    server.use(
      http.get('*/api/imports', ({request}) => {
        const page = new URL(request.url).searchParams.get('page')
        requestedPages.push(page)
        const pageNumber = Number(page)
        return HttpResponse.json({
          content: [{
            id: pageNumber + 1,
            calendarImport: {
              user: {name: `Test User ${pageNumber + 1}`},
              filename: `historic-page-${pageNumber + 1}.ics`,
              created: '2024-01-01T12:00:00Z',
              type: 'ICAL',
              load: {status: 'COMPLETED', lastMessage: 'Success'}
            }
          }],
          totalPages: 2,
          totalElements: 2,
          size: 1,
          number: pageNumber
        })
      })
    )

    renderWithProviders(
      <CourseCalendars
        token='token'
        contextType='course'
        courseName='Course Name'
        courseId={1}
        proxyServer=''
        calendarServer='http://test-server'
        canvasBaseUrl='https://canvas.instructure.com'
      />,
      {
        preloadedState: {
          lti: {server: ''}
        }
      }
    )

    expect(await screen.findByText('historic-page-1.ics')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', {name: '2'}))

    expect(await screen.findByText('historic-page-2.ics')).toBeInTheDocument()
    expect(requestedPages).toContain('1')
  })
})