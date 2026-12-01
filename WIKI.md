# AI ShellPanel - Wiki

Welcome to the AI ShellPanel wiki! This comprehensive guide covers everything you need to know about the AI-powered shell command analysis and explainer tool.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Getting Started](#getting-started)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [API Documentation](#api-documentation)
- [Security](#security)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Troubleshooting](#troubleshooting)

## 🎯 Overview

AI ShellPanel is an intelligent web application that provides detailed explanations and analysis of shell commands using AI technology. Built with Next.js and TypeScript, it helps developers understand complex Linux/Unix commands, learn shell scripting, and master terminal operations with confidence.

**Live Demo**: [https://shellpanel.novitaswebworks.in/](https://shellpanel.novitaswebworks.in/)

## ✨ Features

### Core Features
- **AI-Powered Command Analysis**: Real-time explanations of shell commands
- **Visual Command Breakdown**: Interactive visualization of command components
- **Safety Warnings**: Automatic detection of potentially dangerous commands
- **Educational Examples**: Similar command examples with descriptions
- **Interactive Terminal**: Clean, responsive interface for command input

### Security Features
- **Command Validation**: Blocks malicious commands before execution
- **Pattern Matching**: Detects dangerous operations (rm -rf, destructive commands)
- **Real-time Security Alerts**: Immediate warnings for risky commands
- **Educational Focus**: Designed for learning, not actual command execution

### User Experience
- **Dark/Light Mode**: Automatic theme switching
- **Responsive Design**: Works on desktop, tablet, and mobile
- **Copy Functionality**: One-click copying of command explanations
- **Example Commands**: Pre-loaded safe examples for exploration

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- pnpm (Node.js 22 or newer)
- Groq API key (for AI explanations)

### Quick Start
\`\`\`bash
# Clone the repository
git clone https://github.com/novitaswebworks/shellpanel-ai.git
cd shellpanel-ai

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env.local

# Add your Groq API key to .env.local
# GROQ_API_KEY=your_api_key_here

# Start development server
pnpm dev
\`\`\`

Visit `http://localhost:3000` to see the application running.

## 🔧 Installation

### Local Development

1. **Clone the repository**
   \`\`\`bash
   git clone https://github.com/novitaswebworks/shellpanel-ai.git
   cd shellpanel-ai
   \`\`\`

2. **Install dependencies**
   \`\`\`bash
   pnpm install
   \`\`\`

3. **Environment Setup**
   Create a `.env.local` file in the root directory:
   \`\`\`env
   GROQ_API_KEY=gsk_your_key_here
   \`\`\`

4. **Run the development server**
   \`\`\`bash
   pnpm dev
   \`\`\`

### Production Deployment

#### Vercel (Recommended)
1. Connect your GitHub repository to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy automatically on push to main branch

#### Other Platforms
- **Netlify**: Use the Next.js build configuration
- **Railway**: Connect GitHub repo and add environment variables
- **Self-hosted**: Use `pnpm build` and `pnpm start`

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GROQ_API_KEY` | API key for AI command explanations | Yes |
| `GROQ_MODEL` | Override the Groq model (default `openai/gpt-oss-120b`) | No |


## 📖 Usage

### Basic Usage
1. **Enter a command**: Type any shell command in the input field
2. **Get explanation**: Click "Analyze" to get AI-powered explanation
3. **Learn safely**: Review safety warnings and educational examples
4. **Copy insights**: Use the copy button to save explanations

### Example Commands

#### Safe Examples
- `ls -la` - List files with details
- `grep -r "pattern" .` - Search for text recursively
- `tar -xzvf archive.tar.gz` - Extract compressed archive

#### Commands with Warnings
- `rm -rf /tmp/*` - Shows safety warning about deletion
- `sudo systemctl restart` - Warns about system changes
- `chmod 777 sensitive.txt` - Flags security implications

### Understanding the Output

The AI provides:
- **Overall explanation**: What the command does
- **Component breakdown**: Each flag and parameter
- **Safety notes**: Potential risks and warnings
- **Similar examples**: Related commands for learning

## 🔌 API Documentation

### Endpoints

#### POST /api/explain
Explain a shell command using AI.

**Request:**
\`\`\`json
{
  "command": "tar -xzvf archive.tar.gz"
}
\`\`\`

**Response:**
\`\`\`json
{
  "overall_explanation": "Extracts files from a gzip-compressed tar archive...",
  "component_breakdown": [
    {
      "component": "tar",
      "description": "Archive utility for creating/extracting tar archives"
    }
  ],
  "safety_notes": "This command is safe for extracting archives",
  "examples": [...]
}
\`\`\`

## 🔒 Security

### Command Validation
The application implements multi-layer security:

1. **Pattern Matching**: Detects dangerous command patterns
2. **Blacklist Validation**: Blocks known malicious commands
3. **Educational Focus**: Never executes actual commands
4. **Input Sanitization**: Prevents injection attacks

### Security Categories
- **File Operations**: rm, chmod, chown with warnings
- **System Commands**: shutdown, reboot, systemctl
- **Network Tools**: nmap, netcat, suspicious network commands
- **Data Destruction**: dd, mkfs, fdisk

### Privacy
- **No Personal Data**: Only IP addresses for unique counting
- **No Tracking**: No cookies or persistent tracking
- **Transparent**: All tracking is clearly disclosed

## 🚀 Deployment

### Vercel Deployment
1. **Connect Repository**: Link GitHub repo to Vercel
2. **Environment Variables**: Add `GROQ_API_KEY`
3. **Deploy**: Automatic deployment on push to main

### Environment-Specific Configuration

#### Production
\`\`\`bash
pnpm build
pnpm start
\`\`\`

#### Development
\`\`\`bash
pnpm dev
\`\`\`

#### Testing
\`\`\`bash
pnpm test
pnpm lint
\`\`\`

### Performance Optimization
- **Static Generation**: Optimized for Next.js static generation
- **Image Optimization**: Automatic image optimization
- **Bundle Splitting**: Code splitting for faster loads
- **CDN Ready**: Optimized for CDN deployment

## 🤝 Contributing

### Development Guidelines
1. **Code Style**: Follow TypeScript best practices
2. **Testing**: Add tests for new features
3. **Documentation**: Update wiki for changes
4. **Security**: Always validate user input

### Pull Request Process
1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

### Reporting Issues
- **Bug Reports**: Use GitHub Issues with reproduction steps
- **Feature Requests**: Use GitHub Discussions
- **Security Issues**: Email directly for sensitive issues

## 🔧 Troubleshooting

### Common Issues

#### API Key Not Working
- Verify Groq API key is valid
- Check environment variable name matches exactly
- Ensure API key has proper permissions

#### Build Failures
- Clear `.next` directory: `rm -rf .next`
- Update dependencies: `pnpm update`
- Check Node.js version compatibility

### Debug Mode
Enable debug logging by setting:
\`\`\`bash
DEBUG=shell-panel:* pnpm dev
\`\`\`

### Support
- **GitHub Issues**: [Report bugs here](https://github.com/novitaswebworks/shellpanel-ai/issues)
- **Discussions**: [Ask questions](https://github.com/novitaswebworks/shellpanel-ai/discussions)
- **Wiki**: [Full documentation](https://github.com/novitaswebworks/shellpanel-ai/wiki)

## 📊 Analytics

### Performance Metrics
- **Load Time**: < 3 seconds on good connections
- **API Response**: < 2 seconds for AI explanations
- **Mobile Performance**: Optimized for mobile devices

## 📝 Changelog

### v1.0.0 (Current)
- AI-powered command explanations
- Security validation and warnings
- Responsive design
- Dark/light mode support

### Roadmap
- [ ] PowerShell command support
- [ ] Command history
- [ ] User accounts and favorites
- [ ] Advanced filtering options
- [ ] Multi-language support

## 🙏 Acknowledgments

- **Groq AI**: For providing the AI explanation API
- **Next.js Team**: For the excellent framework
- **Contributors**: All community contributors
- **Users**: Everyone using and providing feedback

---

**Built with ❤️ for the developer community**

For questions, issues, or contributions, please visit our [GitHub repository](https://github.com/novitaswebworks/shellpanel-ai).
